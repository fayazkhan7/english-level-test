import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Compass,
  GraduationCap,
  Info,
  Layers3,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  X,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { Logo } from '../brand/Logo.jsx';
import { ThemeToggle } from '../ui/ThemeToggle.jsx';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/test', label: 'Start Test', icon: ClipboardCheck, end: true },
  { to: '/results', label: 'My Results', icon: BarChart3, end: false },
  { to: '/materials', label: 'Learning Materials', icon: BookOpen, end: true },
  { to: '/recommendations', label: 'Recommendations', icon: Compass, end: true },
  { to: '/cefr', label: 'CEFR Guide', icon: Layers3, end: true },
  { to: '/ielts', label: 'IELTS Guide', icon: GraduationCap, end: true },
  { to: '/settings', label: 'Settings', icon: Settings, end: true },
  { to: '/about', label: 'About', icon: Info, end: true },
];

const MOBILE_QUERY = '(max-width: 1279px)';

function useIsMobileNav() {
  const [isMobile, setIsMobile] = useState(() => (
    typeof window !== 'undefined' ? Boolean(window.matchMedia?.(MOBILE_QUERY)?.matches) : false
  ));

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const query = window.matchMedia(MOBILE_QUERY);
    const handleChange = (event) => setIsMobile(Boolean(event.matches));
    handleChange(query);
    if (query.addEventListener) {
      query.addEventListener('change', handleChange);
      return () => query.removeEventListener('change', handleChange);
    }
    query.addListener?.(handleChange);
    return () => query.removeListener?.(handleChange);
  }, []);

  return isMobile;
}

export function TopNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const isMobile = useIsMobileNav();
  const [open, setOpen] = useState(false);
  const navRef = useRef(null);
  const toggleRef = useRef(null);
  const firstLinkRef = useRef(null);
  const wasOpenRef = useRef(false);

  const close = useCallback(() => setOpen(false), []);
  const handleLogout = useCallback(() => {
    logout();
    navigate('/login', { replace: true });
  }, [logout, navigate]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMobile) setOpen(false);
  }, [isMobile]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const inactive = isMobile && !open;
    nav.inert = inactive;
    if (inactive) nav.setAttribute('aria-hidden', 'true');
    else nav.removeAttribute('aria-hidden');
  }, [isMobile, open]);

  useEffect(() => {
    if (!isMobile || !open) {
      if (wasOpenRef.current && isMobile) toggleRef.current?.focus();
      wasOpenRef.current = false;
      return undefined;
    }

    wasOpenRef.current = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    firstLinkRef.current?.focus();

    const getFocusable = () => Array.from(
      navRef.current?.querySelectorAll('a[href]') ?? [],
    ).filter((node) => !node.hasAttribute('inert'));

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const nodes = getFocusable();
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobile, open]);

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Logo />

        <nav
          id="site-nav"
          ref={navRef}
          className={`site-nav ${open ? 'site-nav--open' : ''}`.trim()}
          aria-label="Primary navigation"
        >
          <ul className="site-nav__list">
            {NAV_ITEMS.map((item, index) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    ref={index === 0 ? firstLinkRef : undefined}
                    to={item.to}
                    end={item.end}
                    onClick={isMobile ? close : undefined}
                    className={({ isActive }) => `site-nav__link ${isActive ? 'site-nav__link--active' : ''}`.trim()}
                  >
                    <Icon size={17} aria-hidden="true" className="site-nav__icon" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
          <p className="site-nav__note">Local-first · saved on this device</p>
        </nav>

        <div className="site-header__actions">
          <ThemeToggle />
          <button
            type="button"
            className="icon-button site-logout"
            aria-label="Log out"
            title="Log out"
            onClick={handleLogout}
          >
            <LogOut size={18} aria-hidden="true" />
            <span className="site-logout__label" aria-hidden="true">Log out</span>
          </button>
          <button
            ref={toggleRef}
            type="button"
            className="icon-button site-menu-toggle"
            aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
          </button>
        </div>
      </div>
      <button
        type="button"
        className={`site-menu-scrim ${open ? 'site-menu-scrim--open' : ''}`.trim()}
        aria-hidden="true"
        tabIndex={-1}
        onClick={close}
      />
    </header>
  );
}
