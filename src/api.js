async function request(url, options = {}) {
  const res = await fetch(url, { credentials: 'same-origin', ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

const json = (method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const api = {
  me: () => request('/api/auth/me'),
  login: (username, password) => request('/api/auth/login', json('POST', { username, password })),
  logout: () => request('/api/auth/logout', { method: 'POST' }),

  resources: () => request('/api/resources'),
  updateResource: (id, patch) => request(`/api/resources/${id}`, json('PATCH', patch)),
  deleteResource: (id) => request(`/api/resources/${id}`, { method: 'DELETE' }),
  fileUrl: (id, download = false) => `/api/resources/${id}/file${download ? '?download=1' : ''}`,

  announcements: () => request('/api/announcements'),
  addAnnouncement: (title, text, className) =>
    request('/api/announcements', json('POST', { title, text, className })),
  deleteAnnouncement: (id) => request(`/api/announcements/${id}`, { method: 'DELETE' }),

  // Upload with progress (fetch has no upload progress, so use XHR)
  upload(formData, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/resources');
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
      xhr.onload = () => {
        let data = {};
        try {
          data = JSON.parse(xhr.responseText);
        } catch {}
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data.error || `Upload failed (${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error('Network error during upload.'));
      xhr.send(formData);
    });
  },
};

export const TYPE_META = {
  homework: { label: 'Homework', icon: '✎', color: 'var(--coral)' },
  slides: { label: 'Slides', icon: '▣', color: 'var(--violet)' },
  notes: { label: 'Notes', icon: '≡', color: 'var(--lime)' },
  other: { label: 'Other', icon: '◆', color: 'var(--sky)' },
};

export function formatSize(bytes) {
  if (!bytes) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

export function dueInfo(dueDate) {
  if (!dueDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate + 'T00:00:00');
  const days = Math.round((due - today) / 86400000);
  let label;
  if (days < 0) label = `Overdue by ${-days} day${days === -1 ? '' : 's'}`;
  else if (days === 0) label = 'Due today';
  else if (days === 1) label = 'Due tomorrow';
  else label = `Due in ${days} days`;
  const tone = days < 0 ? 'late' : days <= 2 ? 'soon' : 'ok';
  return { days, label, tone, date: due.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) };
}

export function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

// Sir Frank's classes. An item with no class is for both.
export const CLASSES = ['Class 11 CT', 'Class 12 CT'];

// The student's chosen class is remembered on their device ('' = show everything)
const CLASS_KEY = 'sf_class';
export const classStore = {
  get: () => {
    const c = localStorage.getItem(CLASS_KEY) || '';
    return CLASSES.includes(c) ? c : '';
  },
  set: (c) => localStorage.setItem(CLASS_KEY, c),
};
export const forClass = (item, c) => !c || !item.className || item.className === c;

// Students' "done" checklist lives in their own browser
const DONE_KEY = 'sf_done';
export const doneStore = {
  get: () => new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]')),
  toggle(id) {
    const s = doneStore.get();
    s.has(id) ? s.delete(id) : s.add(id);
    localStorage.setItem(DONE_KEY, JSON.stringify([...s]));
    return s;
  },
};
