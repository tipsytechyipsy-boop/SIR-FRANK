import { useRef } from 'react';
import { TYPE_META, dueInfo, formatSize, timeAgo } from '../api.js';

/* Card with a 3D tilt that follows the mouse */
export default function ResourceCard({ item, onOpen, done, onToggleDone }) {
  const ref = useRef();
  const meta = TYPE_META[item.type] || TYPE_META.other;
  const due = item.type === 'homework' ? dueInfo(item.dueDate) : null;

  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.transform = `perspective(800px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-4px)`;
    ref.current.style.setProperty('--gx', `${(x + 0.5) * 100}%`);
    ref.current.style.setProperty('--gy', `${(y + 0.5) * 100}%`);
  };
  const reset = () => (ref.current.style.transform = '');

  return (
    <article
      ref={ref}
      className={`card ${done ? 'card--done' : ''}`}
      style={{ '--accent': meta.color }}
      onMouseMove={onMove}
      onMouseLeave={reset}
    >
      <div className="card-top">
        <span className="chip" style={{ color: meta.color }}>
          {meta.icon} {meta.label}
        </span>
        {item.pinned && <span className="chip chip--pin">★ Pinned</span>}
      </div>
      <h3>{item.title}</h3>
      {item.description && <p className="card-desc">{item.description}</p>}
      <div className="card-meta">
        {item.subject && <span>{item.subject}</span>}
        {item.className && <span>{item.className}</span>}
        <span>{timeAgo(item.createdAt)}</span>
        {item.size ? <span>{formatSize(item.size)}</span> : null}
      </div>
      {due && (
        <div className={`due due--${due.tone}`}>
          <span className="due-dot" /> {due.label} · {due.date}
        </div>
      )}
      <div className="card-actions">
        <button className="btn btn--sm" onClick={() => onOpen(item)}>
          {item.fileId ? 'Open' : 'Open link'}
        </button>
        {item.type === 'homework' && onToggleDone && (
          <button className={`btn btn--sm btn--ghost ${done ? 'is-done' : ''}`} onClick={() => onToggleDone(item.id)}>
            {done ? '✓ Done' : 'Mark done'}
          </button>
        )}
      </div>
    </article>
  );
}
