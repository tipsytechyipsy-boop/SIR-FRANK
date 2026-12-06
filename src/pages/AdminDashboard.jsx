import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, TYPE_META, CLASSES, formatSize, timeAgo, dueInfo } from '../api.js';

const EMPTY = { title: '', type: 'homework', description: '', subject: '', className: '', dueDate: '', link: '', pinned: false };

function Toast({ msg }) {
  if (!msg) return null;
  return <div className={`toast toast--${msg.tone}`}>{msg.text}</div>;
}

/* Which class should see this? '' means both classes */
function ClassPicker({ value, onChange }) {
  return (
    <div className="class-picker" role="radiogroup" aria-label="Class">
      <span className="picker-label">For</span>
      {[['', 'Both classes'], ...CLASSES.map((c) => [c, c])].map(([v, label]) => (
        <button type="button" key={label} role="radio" aria-checked={value === v} className={value === v ? 'active' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function UploadForm({ onDone, notify }) {
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [drag, setDrag] = useState(false);
  const [progress, setProgress] = useState(null);
  const inputRef = useRef();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const pick = (f) => {
    if (!f) return;
    setFile(f);
    if (!form.title) setForm((s) => ({ ...s, title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ') }));
    const ext = f.name.split('.').pop().toLowerCase();
    if (['ppt', 'pptx'].includes(ext)) setForm((s) => ({ ...s, type: 'slides' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!file && !form.link) return notify('Attach a file or paste a link.', 'error');
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
    if (file) fd.append('file', file);
    setProgress(0);
    try {
      await api.upload(fd, setProgress);
      notify(`“${form.title}” is live for students.`, 'ok');
      setForm({ ...EMPTY, type: form.type, subject: form.subject, className: form.className });
      setFile(null);
      onDone();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setProgress(null);
    }
  };

  return (
    <form className="panel upload" onSubmit={submit}>
      <div className="panel-head">
        <h2>Upload something</h2>
      </div>

      <div
        className={`dropzone ${drag ? 'drag' : ''} ${file ? 'has-file' : ''}`}
        onClick={() => inputRef.current.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          pick(e.dataTransfer.files[0]);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          hidden
          accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.txt,.csv,.png,.jpg,.jpeg,.gif,.webp,.mp4,.mp3,.zip"
          onChange={(e) => pick(e.target.files[0])}
        />
        {file ? (
          <>
            <strong>{file.name}</strong>
            <span>{formatSize(file.size)} · click to change</span>
          </>
        ) : (
          <>
            <div className="drop-icon">⇪</div>
            <strong>Drop a file here or click to choose</strong>
            <span>PDF, PowerPoint, Word, Excel, images, video · up to 25 MB</span>
          </>
        )}
      </div>

      <div className="type-picker">
        {Object.entries(TYPE_META).map(([k, m]) => (
          <button
            type="button"
            key={k}
            className={form.type === k ? 'active' : ''}
            style={{ '--accent': m.color }}
            onClick={() => setForm({ ...form, type: k })}
          >
            {m.icon} {m.label}
          </button>
        ))}
      </div>

      <ClassPicker value={form.className} onChange={(c) => setForm({ ...form, className: c })} />

      <div className="form-grid">
        <label className="full">
          Title *
          <input className="input" value={form.title} onChange={set('title')} required maxLength={120} />
        </label>
        <label>
          Subject
          <input className="input" value={form.subject} onChange={set('subject')} placeholder="e.g. Maths" maxLength={60} />
        </label>
        {form.type === 'homework' && (
          <label>
            Due date
            <input className="input" type="date" value={form.dueDate} onChange={set('dueDate')} />
          </label>
        )}
        <label className={form.type === 'homework' ? '' : 'full'}>
          Link (optional)
          <input className="input" type="url" value={form.link} onChange={set('link')} placeholder="Google Slides, YouTube…" />
        </label>
        <label className="full">
          Instructions / description
          <textarea className="input" rows={3} value={form.description} onChange={set('description')} maxLength={2000} />
        </label>
        <label className="toggle full">
          <input type="checkbox" checked={form.pinned} onChange={set('pinned')} /> Pin to top
        </label>
      </div>

      {progress !== null && (
        <div className="progress">
          <div style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
      <button className="btn btn--lg" disabled={progress !== null}>
        {progress !== null ? `Uploading ${Math.round(progress * 100)}%` : 'Publish to students'}
      </button>
    </form>
  );
}

function AnnouncementForm({ items, onChange, notify }) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [className, setClassName] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.addAnnouncement(title, text, className);
      setTitle('');
      setText('');
      notify('Announcement posted.', 'ok');
      onChange();
    } catch (err) {
      notify(err.message, 'error');
    }
  };
  const remove = async (id) => {
    await api.deleteAnnouncement(id);
    onChange();
  };
  return (
    <div className="panel panel--board">
      <div className="panel-head">
        <h2>Noticeboard</h2>
      </div>
      <form onSubmit={submit} className="announce-form">
        <input className="input" placeholder="Headline (e.g. Test on Friday!)" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
        <textarea className="input" rows={2} placeholder="Details…" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
        <ClassPicker value={className} onChange={setClassName} />
        <button className="btn btn--sm">Post</button>
      </form>
      <ul className="notices">
        {items.map((a) => (
          <li key={a.id}>
            <button className="icon-btn icon-btn--sm" onClick={() => remove(a.id)} aria-label="Delete">✕</button>
            {a.title && <h4>{a.title}</h4>}
            {a.text && <p>{a.text}</p>}
            <small>{a.className || 'Both classes'} · {timeAgo(a.createdAt)}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function AdminDashboard() {
  const nav = useNavigate();
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState([]);
  const [notices, setNotices] = useState([]);
  const [msg, setMsg] = useState(null);
  const timer = useRef();

  const notify = (text, tone = 'ok') => {
    setMsg({ text, tone });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 3500);
  };
  const load = () => {
    api.resources().then(setItems);
    api.announcements().then(setNotices);
  };

  useEffect(() => {
    api.me().then((r) => {
      if (!r.admin) nav('/admin/login', { replace: true });
      else {
        setReady(true);
        load();
      }
    });
  }, [nav]);

  const changeClass = async (r, className) => {
    await api.updateResource(r.id, { className });
    notify(`Moved to ${className || 'both classes'}.`, 'ok');
    load();
  };
  const togglePin = async (r) => {
    await api.updateResource(r.id, { pinned: !r.pinned });
    load();
  };
  const remove = async (r) => {
    if (!confirm(`Delete “${r.title}”? Students will no longer see it.`)) return;
    try {
      await api.deleteResource(r.id);
      notify('Deleted.', 'ok');
      load();
    } catch (e) {
      notify(e.message, 'error');
    }
  };
  const logout = async () => {
    await api.logout();
    nav('/');
  };

  if (!ready) return <section className="page center"><p className="muted">Checking login…</p></section>;

  const downloads = items.reduce((s, r) => s + (r.downloads || 0), 0);

  return (
    <section className="page">
      <div className="admin-head">
        <div>
          <p className="eyebrow">Teacher dashboard</p>
          <h1 className="title">Welcome back, Sir Frank 👋</h1>
        </div>
        <button className="btn btn--ghost" onClick={logout}>Log out</button>
      </div>

      <div className="stats stats--admin">
        <div className="stat" style={{ '--accent': 'var(--lime)' }}><strong>{items.length}</strong><span>Resources</span></div>
        {CLASSES.map((c, i) => (
          <div key={c} className="stat" style={{ '--accent': i ? 'var(--sky)' : 'var(--coral)' }}>
            <strong>{items.filter((r) => r.className === c || !r.className).length}</strong>
            <span>{c}</span>
          </div>
        ))}
        <div className="stat" style={{ '--accent': 'var(--violet)' }}><strong>{downloads}</strong><span>Downloads</span></div>
      </div>

      <div className="admin-grid">
        <UploadForm onDone={load} notify={notify} />
        <AnnouncementForm items={notices} onChange={load} notify={notify} />
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>Everything you've shared</h2>
        </div>
        {items.length === 0 ? (
          <p className="empty">Nothing uploaded yet. Your first upload will appear here.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Title</th><th>Type</th><th>Class</th><th>Subject</th><th>Due</th><th>Downloads</th><th>Added</th><th /></tr>
              </thead>
              <tbody>
                {items.map((r) => {
                  const m = TYPE_META[r.type] || TYPE_META.other;
                  const d = r.type === 'homework' ? dueInfo(r.dueDate) : null;
                  return (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.title}</strong>
                        <small>{r.fileName || r.link}</small>
                      </td>
                      <td><span className="chip" style={{ color: m.color }}>{m.icon} {m.label}</span></td>
                      <td>
                        <select
                          className="input input--inline"
                          value={r.className || ''}
                          onChange={(e) => changeClass(r, e.target.value)}
                          aria-label="Class"
                        >
                          <option value="">Both</option>
                          {CLASSES.map((c) => <option key={c}>{c}</option>)}
                        </select>
                      </td>
                      <td>{r.subject || '—'}</td>
                      <td>{d ? <span className={`due due--${d.tone}`}>{d.label}</span> : '—'}</td>
                      <td>{r.downloads || 0}</td>
                      <td>{timeAgo(r.createdAt)}</td>
                      <td className="row-actions">
                        <button className={`icon-btn ${r.pinned ? 'pinned' : ''}`} title={r.pinned ? 'Unpin' : 'Pin'} onClick={() => togglePin(r)}>★</button>
                        {r.fileId && <a className="icon-btn" title="Open" href={api.fileUrl(r.id)} target="_blank" rel="noreferrer">↗</a>}
                        <button className="icon-btn danger" title="Delete" onClick={() => remove(r)}>🗑</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Toast msg={msg} />
    </section>
  );
}
