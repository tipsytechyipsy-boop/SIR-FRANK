import { useEffect, useState } from 'react';
import { Routes, Route, NavLink, Link, useLocation } from 'react-router-dom';
import Home from './pages/Home.jsx';
import Resources from './pages/Resources.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';

function CursorGlow() {
  useEffect(() => {
    const move = (e) => {
      document.documentElement.style.setProperty('--mx', `${e.clientX}px`);
      document.documentElement.style.setProperty('--my', `${e.clientY}px`);
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, []);
  return <div className="cursor-glow" aria-hidden />;
}

function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [loc.pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <header className={`nav ${scrolled ? 'nav--solid' : ''}`}>
      <Link to="/" className="brand">
        <img src="/favicon.svg" alt="" width="30" height="30" />
        <span>
          Sir Frank<em>.</em>
        </span>
      </Link>
      <button className="nav-toggle" onClick={() => setOpen(!open)} aria-label="Menu">
        {open ? '✕' : '☰'}
      </button>
      <nav className={open ? 'open' : ''}>
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/resources?type=homework">Homework</NavLink>
        <NavLink to="/resources?type=slides">Slides</NavLink>
        <NavLink to="/resources?type=notes">Notes</NavLink>
        <NavLink to="/resources" className="nav-cta">All resources →</NavLink>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div>
        <strong>Sir Frank's Classroom</strong>
        <p>Everything you need for class, in one place.</p>
      </div>
      <div className="footer-links">
        <Link to="/resources">Resources</Link>
        <Link to="/admin">Teacher login</Link>
      </div>
      <small>© {new Date().getFullYear()} Sir Frank</small>
      <p className="credit">
        Created by Sir Frank's fav student <strong>Benniton Fernandes</strong> <span aria-hidden>💚</span>
      </p>
    </footer>
  );
}

export default function App() {
  const loc = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0); // newer browsers return a Promise here, so keep it out of the cleanup slot
  }, [loc.pathname]);
  return (
    <>
      <CursorGlow />
      <Nav />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route
            path="*"
            element={
              <section className="page center">
                <h1 className="display">404</h1>
                <p>This page skipped class.</p>
                <Link className="btn" to="/">Go home</Link>
              </section>
            }
          />
        </Routes>
      </main>
      <Footer />
    </>
  );
}
