// Storage adapter: MongoDB Atlas (GridFS) when MONGODB_URI is set, otherwise local disk.
// Render's free tier has an ephemeral disk, so use MongoDB in production.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';

const newId = () => crypto.randomBytes(12).toString('hex');

/* ---------------- Local disk storage (dev / Render persistent disk) ---------------- */
function createLocalStorage(dataDir) {
  const uploadsDir = path.join(dataDir, 'uploads');
  const dbFile = path.join(dataDir, 'db.json');
  fs.mkdirSync(uploadsDir, { recursive: true });

  const read = () => {
    try {
      return JSON.parse(fs.readFileSync(dbFile, 'utf8'));
    } catch {
      return { resources: [], announcements: [] };
    }
  };
  const write = (db) => {
    const tmp = dbFile + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, dbFile);
  };

  return {
    kind: 'local',
    async list(collection) {
      return read()[collection] || [];
    },
    async get(collection, id) {
      return (read()[collection] || []).find((x) => x.id === id) || null;
    },
    async insert(collection, doc) {
      const db = read();
      const item = { id: newId(), createdAt: new Date().toISOString(), ...doc };
      db[collection] = [item, ...(db[collection] || [])];
      write(db);
      return item;
    },
    async update(collection, id, patch) {
      const db = read();
      const list = db[collection] || [];
      const i = list.findIndex((x) => x.id === id);
      if (i === -1) return null;
      list[i] = { ...list[i], ...patch, id };
      write(db);
      return list[i];
    },
    async remove(collection, id) {
      const db = read();
      const item = (db[collection] || []).find((x) => x.id === id);
      db[collection] = (db[collection] || []).filter((x) => x.id !== id);
      write(db);
      return item || null;
    },
    async saveFile(buffer) {
      const fileId = newId();
      await fs.promises.writeFile(path.join(uploadsDir, fileId), buffer);
      return fileId;
    },
    async openFile(fileId) {
      if (!/^[a-f0-9]{24}$/.test(fileId)) return null;
      const p = path.join(uploadsDir, fileId);
      if (!fs.existsSync(p)) return null;
      return fs.createReadStream(p);
    },
    async deleteFile(fileId) {
      if (!/^[a-f0-9]{24}$/.test(fileId)) return;
      await fs.promises.rm(path.join(uploadsDir, fileId), { force: true });
    },
  };
}

/* ---------------- MongoDB Atlas storage (recommended for Render) ---------------- */
async function createMongoStorage(uri) {
  const { MongoClient, GridFSBucket, ObjectId } = await import('mongodb');
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || 'sirfrank');
  const bucket = new GridFSBucket(db, { bucketName: 'files' });
  const clean = (doc) => {
    if (!doc) return null;
    const { _id, ...rest } = doc;
    return rest;
  };

  return {
    kind: 'mongodb',
    async list(collection) {
      return (await db.collection(collection).find().sort({ createdAt: -1 }).toArray()).map(clean);
    },
    async get(collection, id) {
      return clean(await db.collection(collection).findOne({ id }));
    },
    async insert(collection, doc) {
      const item = { id: newId(), createdAt: new Date().toISOString(), ...doc };
      await db.collection(collection).insertOne({ ...item });
      return item;
    },
    async update(collection, id, patch) {
      const { id: _ignore, ...rest } = patch;
      await db.collection(collection).updateOne({ id }, { $set: rest });
      return clean(await db.collection(collection).findOne({ id }));
    },
    async remove(collection, id) {
      const item = await db.collection(collection).findOne({ id });
      await db.collection(collection).deleteOne({ id });
      return clean(item);
    },
    async saveFile(buffer, filename) {
      return new Promise((resolve, reject) => {
        const up = bucket.openUploadStream(filename || 'file');
        Readable.from(buffer).pipe(up).on('error', reject).on('finish', () => resolve(up.id.toString()));
      });
    },
    async openFile(fileId) {
      if (!ObjectId.isValid(fileId)) return null;
      const _id = new ObjectId(fileId);
      const found = await bucket.find({ _id }).limit(1).toArray();
      if (!found.length) return null;
      return bucket.openDownloadStream(_id);
    },
    async deleteFile(fileId) {
      if (!ObjectId.isValid(fileId)) return;
      try {
        await bucket.delete(new ObjectId(fileId));
      } catch {
        /* already gone */
      }
    },
  };
}

export async function createStorage() {
  if (process.env.MONGODB_URI) return createMongoStorage(process.env.MONGODB_URI);
  return createLocalStorage(process.env.DATA_DIR || path.resolve('data'));
}
