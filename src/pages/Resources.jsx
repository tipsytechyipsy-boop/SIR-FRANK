import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, classStore, doneStore, forClass, TYPE_META } from '../api.js';
import ClassSwitcher from '../components/ClassSwitcher.jsx';
import ResourceCard from '../components/ResourceCard.jsx';
import PreviewModal from '../components/PreviewModal.jsx';

const TABS = ['all', 'homework', 'slides', 'notes', 'other'];

export default function Resources() {
  const [params, setParams] = useSearchParams();
  const type = TABS.includes(params.get('type')) ? params.get('type') : 'all';
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');
  const [hideDone, setHideDone] = useState(false);
  const [open, setOpen] = useState(null);
  const [done, setDone] = useState(() => doneStore.get());
  const [myClass, setMyClass] = useState(() => classStore.get());
  const pickClass = (c) => {
    classStore.set(c);
    setMyClass(c);
  };

  useEffect(() => {
    api.resources().then(setItems).catch((e) => setError(e.message));
  }, []);

  const subjects = useMemo(
    () => [...new Set((items || []).map((r) => r.subject).filter(Boolean))].sort(),
    [items]
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (items || []).filter(
      (r) =>
        (type === 'all' || r.type === type) &&
        forClass(r, myClass) &&
        (!subject || r.subject === subject) &&
        (!hideDone || !done.has(r.id)) &&
        (!needle ||
          [r.title, r.description, r.subject, r.className, r.fileName].join(' ').toLowerCase().includes(needle))
    );
  }, [items, type, subject, q, hideDone, done, myClass]);

  const openItem = (it) => (it.fileId ? setOpen(it) : window.open(it.link, '_blank', 'noopener'));

  return (
    <section className="page">
      <div className="section-head">
        <p className="eyebrow">Library</p>
        <h1 className="title">Class resources</h1>
      </div>

      <div className="class-bar class-bar--page">
        <ClassSwitcher value={myClass} onChange={pickClass} />
      </div>

      <div className="toolbar">
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={type === t}
              className={type === t ? 'active' : ''}
              onClick={() => setParams(t === 'all' ? {} : { type: t })}
            >
              {t === 'all' ? 'All' : TYPE_META[t].label}
            </button>
          ))}
        </div>
        <div className="filters">
          <input
            className="input"
            type="search"
            placeholder="Search titles, topics…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {subjects.length > 0 && (
            <select className="input" value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">All subjects</option>
              {subjects.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
          {(type === 'homework' || type === 'all') && (
            <label className="toggle">
              <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />
              Hide done
            </label>
          )}
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      {items === null && !error && (
        <div className="grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card skeleton" />
          ))}
        </div>
      )}
      {items && filtered.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon">🔭</div>
          <p>Nothing here yet{q ? ` for “${q}”` : ''}.</p>
        </div>
      )}
      <div className="grid">
        {filtered.map((r) => (
          <ResourceCard
            key={r.id}
            item={r}
            onOpen={openItem}
            done={done.has(r.id)}
            onToggleDone={(id) => setDone(new Set(doneStore.toggle(id)))}
          />
        ))}
      </div>

      {open && <PreviewModal item={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
