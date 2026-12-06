import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { api, TYPE_META, dueInfo, formatSize } from '../api.js';

export default function PreviewModal({ item, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  if (!item) return null;
  const meta = TYPE_META[item.type] || TYPE_META.other;
  const mime = item.mimeType || '';
  const url = item.fileId ? api.fileUrl(item.id) : null;
  const due = item.type === 'homework' ? dueInfo(item.dueDate) : null;

  let preview;
  if (!url) preview = null;
  else if (mime === 'application/pdf') preview = <iframe title={item.title} src={url} />;
  else if (mime.startsWith('image/')) preview = <img src={url} alt={item.title} />;
  else if (mime.startsWith('video/')) preview = <video src={url} controls />;
  else if (mime.startsWith('audio/')) preview = <audio src={url} controls />;
  else if (mime === 'text/plain') preview = <iframe title={item.title} src={url} className="text-frame" />;
  else
    preview = (
      <div className="no-preview">
        <div className="no-preview-icon">{meta.icon}</div>
        <p>
          <strong>{item.fileName}</strong>
          <br />
          This file opens in PowerPoint, Word or Google Slides. Download it to view.
        </p>
      </div>
    );

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={item.title}>
        <header className="modal-head">
          <div>
            <span className="chip" style={{ color: meta.color }}>
              {meta.icon} {meta.label}
            </span>
            <h2>{item.title}</h2>
            {due && <div className={`due due--${due.tone}`}><span className="due-dot" /> {due.label} · {due.date}</div>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </header>
        {item.description && <p className="modal-desc">{item.description}</p>}
        {preview && <div className="modal-preview">{preview}</div>}
        <footer className="modal-actions">
          {url && (
            <a className="btn" href={api.fileUrl(item.id, true)}>
              ↓ Download {item.size ? `(${formatSize(item.size)})` : ''}
            </a>
          )}
          {item.link && (
            <a className="btn btn--ghost" href={item.link} target="_blank" rel="noopener noreferrer">
              Open link ↗
            </a>
          )}
        </footer>
      </div>
    </div>,
    document.body
  );
}
