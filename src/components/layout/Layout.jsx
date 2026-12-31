import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { TopNav } from './TopNav.jsx';

export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [pathname]);

  return null;
}

export function Layout() {
  const { pathname } = useLocation();

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <ScrollToTop />
      <TopNav />
      <main id="main-content" className="app-content" tabIndex={-1}>
        <div className="route-view" key={pathname}>
          <Outlet />
        </div>
      </main>
      <footer className="app-footer">
        <div className="container app-footer__inner">
          <span className="app-footer__brand">Lingua · English assessment</span>
          <span className="app-footer__meta">© {new Date().getFullYear()} · Your data stays on this device</span>
        </div>
      </footer>
    </div>
  );
}
