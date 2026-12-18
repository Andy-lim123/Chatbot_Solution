import { useEffect, useState } from 'react';
import { Menu, X, ArrowUpRight, MessageCircle } from 'lucide-react';
import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import { useChat } from '../features/chat/ChatContext';

const navItems = [
  { label: 'Home', to: '/' },
  { label: 'Game Guide', to: '/guide' },
  { label: 'Gangs', to: '/gangs' },
  { label: 'Hideouts', to: '/hideouts' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Support', to: '/support' },
];

export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Kalsada home">
      <svg viewBox="0 0 42 42" aria-hidden="true"><path d="M5 4h9v14L27 4h11L22 20l17 18H27L14 23v15H5z" fill="currentColor" /><path d="M1 36L36 1" stroke="#d7a947" strokeWidth="3" /></svg>
      <span>KALSADA<small>Own the streets.</small></span>
    </Link>
  );
}

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const { openChat } = useChat();

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <nav id="main-menu" className={`main-nav${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => isActive ? 'active' : ''}>{item.label}</NavLink>
            ))}
            <button className="button button--gold nav-support" onClick={openChat}><MessageCircle size={17} aria-hidden="true" />Chat support</button>
          </nav>
          <button className="menu-toggle" aria-expanded={menuOpen} aria-controls="main-menu" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} onClick={() => setMenuOpen((value) => !value)}>
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </header>
      <main id="main-content"><Outlet /></main>
      <footer className="site-footer">
        <div className="container footer-grid">
          <div><Brand /><p>An original Filipino urban crew-building game.<br />Currently in development.</p></div>
          <div><span className="footer-label">Explore</span><Link to="/guide">Game guide</Link><Link to="/gangs">Meet the gangs</Link><Link to="/hideouts">Hideout tiers</Link></div>
          <div><span className="footer-label">Need a hand?</span><Link to="/faq">Player FAQ</Link><Link to="/support">Support & escalation <ArrowUpRight size={14} aria-hidden="true" /></Link><button className="text-button" onClick={openChat}>Open support chat</button></div>
        </div>
        <div className="container footer-bottom"><span>© 2026 Kalsada</span><span>Formerly Kurogane District · Concept visuals, not released gameplay.</span></div>
      </footer>
    </div>
  );
}
