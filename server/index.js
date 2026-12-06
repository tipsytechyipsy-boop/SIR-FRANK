import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createStorage } from './storage.js';

const isProd = process.env.NODE_ENV === 'production';
// In dev Vite owns PORT (5173) and proxies /api here; Render sets PORT in production.
const PORT = isProd ? process.env.PORT || 3001 : process.env.API_PORT || 3001;
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'sirfrank').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const MAX_MB = Number(process.env.MAX_UPLOAD_MB || 25);

if (!ADMIN_PASSWORD) {
  console.error('ADMIN_PASSWORD is not set. Copy .env.example to .env and set it (or set it in Render).');
  process.exit(1);
}
if (isProd && !process.env.JWT_SECRET) {
  console.error('JWT_SECRET must be set in production.');
  process.exit(1);
}
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const passwordHash = bcrypt.hashSync(ADMIN_PASSWORD, 10);

const store = await createStorage();
console.log(`Storage: ${store.kind}`);

const app = express();
app.set('trust proxy', 1); // Render runs behind a proxy
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

/* ---------------- Auth ---------------- */
const COOKIE = 'sf_admin';
const failures = new Map(); // ip -> { count, until }

function requireAdmin(req, res, next) {
  try {
    const token = req.cookies[COOKIE];
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.role !== 'admin') throw new Error('not admin');
    next();
  } catch {
    res.status(401).json({ error: 'Please log in as admin.' });
  }
}

app.post('/api/auth/login', async (req, res) => {
  const ip = req.ip;
  const f = failures.get(ip);
  if (f && f.count >= 5 && f.until > Date.now()) {
    const mins = Math.ceil((f.until - Date.now()) / 60000);
    return res.status(429).json({ error: `Too many attempts. Try again in ${mins} min.` });
  }
  const { username = '', password = '' } = req.body || {};
  const ok =
    String(username).trim().toLowerCase() === ADMIN_USERNAME &&
    (await bcrypt.compare(String(password), passwordHash));
  if (!ok) {
    const next = { count: (f && f.until > Date.now() ? f.count : 0) + 1, until: Date.now() + 15 * 60000 };
    failures.set(ip, next);
    return res.status(401).json({ error: 'Wrong username or password.' });
  }
  failures.delete(ip);
  const token = jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '7d' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 7 * 24 * 3600 * 1000,
  });
  res.json({ ok: true });
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie(COOKIE);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  try {
    jwt.verify(req.cookies[COOKIE], JWT_SECRET);
    res.json({ admin: true });
  } catch {
    res.json({ admin: false });
  }
});

/* ---------------- Resources ---------------- */
const TYPES = ['homework', 'slides', 'notes', 'other'];
// Sir Frank's classes. An empty class means "for both classes".
const CLASSES = ['Class 11 CT', 'Class 12 CT'];
const cls = (v) => (CLASSES.includes(v) ? v : '');
const ALLOWED_EXT = [
  '.pdf', '.ppt', '.pptx', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.csv',
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.mp4', '.mp3', '.zip',
];
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXT.includes(ext)) cb(null, true);
    else cb(new Error(`File type ${ext || '(none)'} is not allowed.`));
  },
});

const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const validUrl = (u) => {
  if (!u) return '';
  try {
    const url = new URL(u);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch {
    return '';
  }
};

app.get('/api/resources', async (req, res) => {
  const list = await store.list('resources');
  list.sort((a, b) => (b.pinned === true) - (a.pinned === true) || b.createdAt.localeCompare(a.createdAt));
  res.json(list);
});

app.post('/api/resources', requireAdmin, (req, res, next) => {
  upload.single('file')(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    try {
      const b = req.body || {};
      const title = str(b.title, 120);
      const type = TYPES.includes(b.type) ? b.type : 'other';
      const link = validUrl(str(b.link, 1000));
      if (!title) return res.status(400).json({ error: 'Title is required.' });
      if (!req.file && !link) return res.status(400).json({ error: 'Attach a file or add a link.' });

      let file = null;
      if (req.file) {
        const fileId = await store.saveFile(req.file.buffer, req.file.originalname);
        file = {
          fileId,
          fileName: str(req.file.originalname, 200),
          mimeType: req.file.mimetype,
          size: req.file.size,
        };
      }
      const item = await store.insert('resources', {
        title,
        type,
        description: str(b.description, 2000),
        subject: str(b.subject, 60),
        className: cls(b.className),
        dueDate: /^\d{4}-\d{2}-\d{2}$/.test(b.dueDate || '') ? b.dueDate : '',
        link,
        pinned: b.pinned === 'true',
        downloads: 0,
        ...(file || {}),
      });
      res.status(201).json(item);
    } catch (e) {
      next(e);
    }
  });
});

app.patch('/api/resources/:id', requireAdmin, async (req, res) => {
  const b = req.body || {};
  const patch = {};
  if ('title' in b) patch.title = str(b.title, 120);
  if ('description' in b) patch.description = str(b.description, 2000);
  if ('subject' in b) patch.subject = str(b.subject, 60);
  if ('className' in b) patch.className = cls(b.className);
  if ('type' in b && TYPES.includes(b.type)) patch.type = b.type;
  if ('pinned' in b) patch.pinned = Boolean(b.pinned);
  if ('dueDate' in b) patch.dueDate = /^\d{4}-\d{2}-\d{2}$/.test(b.dueDate || '') ? b.dueDate : '';
  const item = await store.update('resources', req.params.id, patch);
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json(item);
});

app.delete('/api/resources/:id', requireAdmin, async (req, res) => {
  const item = await store.remove('resources', req.params.id);
  if (!item) return res.status(404).json({ error: 'Not found' });
  if (item.fileId) await store.deleteFile(item.fileId);
  res.json({ ok: true });
});

const INLINE_TYPES = /^(application\/pdf|image\/(png|jpeg|gif|webp)|text\/plain|video\/mp4|audio\/mpeg)$/;

app.get('/api/resources/:id/file', async (req, res) => {
  const item = await store.get('resources', req.params.id);
  if (!item || !item.fileId) return res.status(404).json({ error: 'File not found' });
  const stream = await store.openFile(item.fileId);
  if (!stream) return res.status(404).json({ error: 'File not found' });

  const download = req.query.download === '1' || !INLINE_TYPES.test(item.mimeType || '');
  if (download) {
    store.update('resources', item.id, { downloads: (item.downloads || 0) + 1 }).catch(() => {});
  }
  const safeName = encodeURIComponent(item.fileName || 'file');
  res.setHeader('Content-Type', INLINE_TYPES.test(item.mimeType || '') ? item.mimeType : 'application/octet-stream');
  res.setHeader('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${safeName}`);
  res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'");
  if (item.size) res.setHeader('Content-Length', item.size);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
});

/* ---------------- Announcements ---------------- */
app.get('/api/announcements', async (req, res) => {
  res.json(await store.list('announcements'));
});

app.post('/api/announcements', requireAdmin, async (req, res) => {
  const title = str(req.body?.title, 120);
  const text = str(req.body?.text, 1000);
  if (!title && !text) return res.status(400).json({ error: 'Write something first.' });
  res.status(201).json(await store.insert('announcements', { title, text, className: cls(req.body?.className) }));
});

app.delete('/api/announcements/:id', requireAdmin, async (req, res) => {
  await store.remove('announcements', req.params.id);
  res.json({ ok: true });
});

app.get('/api/health', (req, res) => res.json({ ok: true, storage: store.kind }));

/* ---------------- Frontend (production) ---------------- */
const dist = path.resolve('dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get(/^(?!\/api\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong.' });
});

app.listen(PORT, () => console.log(`Sir Frank's Classroom API on http://localhost:${PORT}`));
