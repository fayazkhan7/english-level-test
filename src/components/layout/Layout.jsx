import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Sidebar } from './Sidebar.jsx';
import { Logo } from '../brand/Logo.jsx';
import { ThemeToggle } from '../ui/ThemeToggle.jsx';
import { IconButton } from '../ui/IconButton.jsx';
import { STORAGE_KEYS } from '../../services/storageService.js';

function readCollapsed() {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.sidebar) === 'collapsed';
  } catch {
    return false;
  }
}

export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}

export function Layout() {
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => (
    typeof window !== 'undefined' ? window.matchMedia?.('(max-width: 899px)')?.matches ?? false : false
  ));
  const toggleRef = useRef(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const query = window.matchMedia('(max-width: 899px)');
    const handleChange = (event) => {
      setIsMobile(Boolean(event.matches));
      if (!event.matches) setMobileOpen(false);
    };
    setIsMobile(Boolean(query.matches));
    if (query.addEventListener) {
      query.addEventListener('change', handleChange);
      return () => query.removeEventListener('change', handleChange);
    }
    query.addListener?.(handleChange);
    return () => query.removeListener?.(handleChange);
  }, []);

  const toggleCollapse = useCallback(() => {
    setCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(STORAGE_KEYS.sidebar, next ? 'collapsed' : 'expanded');
      } catch {
        // Sidebar state still applies for this session.
      }
      return next;
    });
  }, []);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  return (
    <div className="app-shell" data-collapsed={collapsed ? 'true' : 'false'}>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <ScrollToTop />
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={closeMobile}
        isMobile={isMobile}
        toggleRef={toggleRef}
      />
      <button
        type="button"
        className={`sidebar-scrim ${mobileOpen ? 'sidebar-scrim--open' : ''}`.trim()}
        aria-hidden="true"
        tabIndex={-1}
        onClick={closeMobile}
      />
      <div className="app-main">
        <header className="mobile-topbar">
          <IconButton
            ref={toggleRef}
            label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="app-sidebar"
            onClick={() => setMobileOpen((value) => !value)}
          >
            <Menu size={22} aria-hidden="true" />
          </IconButton>
          <Logo compact={false} />
          <ThemeToggle />
        </header>
        <main id="main-content" className="app-content" tabIndex={-1}>
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>© {new Date().getFullYear()} Lingua</span>
          <span aria-hidden="true">·</span>
          <span>All data stays on this device</span>
        </footer>
      </div>
    </div>
  );
}
