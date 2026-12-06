import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, classStore, doneStore, dueInfo, forClass, timeAgo } from '../api.js';
import ClassSwitcher from '../components/ClassSwitcher.jsx';
import ResourceCard from '../components/ResourceCard.jsx';
import PreviewModal from '../components/PreviewModal.jsx';

const Hero3D = lazy(() => import('../components/Hero3D.jsx'));

const WORDS = ['homework', 'slides', 'notes', 'deadlines'];

function RotatingWord() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % WORDS.length), 2200);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="rotator" key={i}>
      {WORDS[i]}
    </span>
  );
}

function CountUp({ to }) {
  const [n, setN] = useState(0);
  const ref = useRef();
  useEffect(() => {
    let raf;
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      const start = performance.now();
      const tick = (t) => {
        const p = Math.min(1, (t - start) / 1000);
        setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      obs.disconnect();
    });
    obs.observe(ref.current);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);
  return <span ref={ref}>{n}</span>;
}

/* Fade sections in as they scroll into view */
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll('.reveal');
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('in')),
      { threshold: 0.12 }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  });
}

export default function Home() {
  const [resources, setResources] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [open, setOpen] = useState(null);
  const [done, setDone] = useState(() => doneStore.get());
  const [myClass, setMyClass] = useState(() => classStore.get());
  const pickClass = (c) => {
    classStore.set(c);
    setMyClass(c);
  };
  useReveal();

  useEffect(() => {
    api.resources().then(setResources).catch(() => {});
    api.announcements().then(setAnnouncements).catch(() => {});
  }, []);

  const mine = resources.filter((r) => forClass(r, myClass));
  const notices = announcements.filter((a) => forClass(a, myClass));
  const count = (t) => mine.filter((r) => r.type === t).length;
  const dueSoon = mine
    .filter((r) => r.type === 'homework' && r.dueDate && dueInfo(r.dueDate).days >= 0 && !done.has(r.id))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 3);
  const latest = mine.slice(0, 6);

  return (
    <>
      <section className="hero">
        <div className="hero-bg" aria-hidden>
          <Suspense fallback={<div className="hero-canvas hero-fallback" />}>
            <Hero3D />
          </Suspense>
        </div>
        <div className="hero-content">
          <p className="eyebrow">
            <span className="live-dot" /> Sir Frank's online classroom
          </p>
          <h1 className="display">
            All your <RotatingWord />
            <br />
            in one place.
          </h1>
          <p className="lead">
            Download this week's homework, flip through lesson slides and catch up on notes — any time, on any device.
          </p>
          <div className="hero-actions">
            <Link to="/resources" className="btn btn--lg">Browse resources →</Link>
            <Link to="/resources?type=homework" className="btn btn--lg btn--ghost">See homework</Link>
          </div>
        </div>
        <div className="scroll-hint" aria-hidden>scroll</div>
      </section>

      <div className="class-bar reveal">
        <ClassSwitcher value={myClass} onChange={pickClass} />
      </div>

      <section className="stats reveal">
        {[
          ['homework', 'Homework tasks', 'var(--coral)'],
          ['slides', 'Slide decks', 'var(--violet)'],
          ['notes', 'Sets of notes', 'var(--lime)'],
        ].map(([t, label, color]) => (
          <Link key={t} to={`/resources?type=${t}`} className="stat" style={{ '--accent': color }}>
            <strong><CountUp to={count(t)} /></strong>
            <span>{label}</span>
          </Link>
        ))}
      </section>

      <section className="split reveal">
        <div className="panel">
          <div className="panel-head">
            <h2>Due soon</h2>
            <Link to="/resources?type=homework">All homework →</Link>
          </div>
          {dueSoon.length === 0 ? (
            <p className="empty">Nothing due right now. Enjoy it while it lasts 😄</p>
          ) : (
            <ul className="due-list">
              {dueSoon.map((r) => {
                const d = dueInfo(r.dueDate);
                return (
                  <li key={r.id} onClick={() => setOpen(r)}>
                    <div className={`due-badge due--${d.tone}`}>
                      <strong>{d.days}</strong>
                      <small>{d.days === 1 ? 'day' : 'days'}</small>
                    </div>
                    <div>
                      <h4>{r.title}</h4>
                      <span>{[r.subject, r.className, d.date].filter(Boolean).join(' · ')}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="panel panel--board">
          <div className="panel-head">
            <h2>Noticeboard</h2>
          </div>
          {notices.length === 0 ? (
            <p className="empty">No announcements yet.</p>
          ) : (
            <ul className="notices">
              {notices.slice(0, 4).map((a) => (
                <li key={a.id}>
                  {a.title && <h4>{a.title}</h4>}
                  {a.text && <p>{a.text}</p>}
                  <small>{a.className ? `${a.className} · ` : ''}{timeAgo(a.createdAt)}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="section reveal">
        <div className="section-head">
          <p className="eyebrow">Fresh uploads</p>
          <h2 className="title">Latest from Sir Frank{myClass ? ` · ${myClass}` : ''}</h2>
        </div>
        {latest.length === 0 ? (
          <p className="empty">No uploads yet — check back soon.</p>
        ) : (
          <div className="grid">
            {latest.map((r) => (
              <ResourceCard
                key={r.id}
                item={r}
                onOpen={(it) => (it.fileId ? setOpen(it) : window.open(it.link, '_blank', 'noopener'))}
                done={done.has(r.id)}
                onToggleDone={(id) => setDone(new Set(doneStore.toggle(id)))}
              />
            ))}
          </div>
        )}
      </section>

      <section className="section features reveal">
        {[
          ['✎', 'Homework tracker', 'See what is due and tick tasks off as you finish them. Your checklist is saved on your device.'],
          ['▣', 'Slides in your browser', 'Open lesson PDFs and images right here, or download PowerPoints to review before a test.'],
          ['≡', 'Notes, anytime', 'Missed a lesson? Every set of notes Sir Frank shares is waiting for you here.'],
        ].map(([icon, title, text]) => (
          <div className="feature" key={title}>
            <div className="feature-icon">{icon}</div>
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </section>

      {open && <PreviewModal item={open} onClose={() => setOpen(null)} />}
    </>
  );
}
