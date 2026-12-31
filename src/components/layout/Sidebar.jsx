import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3,
  ClipboardCheck,
  Compass,
  GraduationCap,
  Info,
  Layers3,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
} from 'lucide-react';
import { Logo } from '../brand/Logo.jsx';
import { ThemeToggle } from '../ui/ThemeToggle.jsx';
import { IconButton } from '../ui/IconButton.jsx';

export const SIDEBAR_NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/test', label: 'Start English Test', icon: ClipboardCheck, end: true },
  { to: '/results', label: 'My Results', icon: BarChart3, end: false },
  { to: '/recommendations', label: 'Learning Recommendations', icon: Compass, end: true },
  { to: '/cefr', label: 'CEFR Guide', icon: Layers3, end: true },
  { to: '/ielts', label: 'IELTS Guide', icon: GraduationCap, end: true },
  { to: '/settings', label: 'Settings', icon: Settings, end: true },
  { to: '/about', label: 'About Lingua', icon: Info, end: true },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  isMobile,
  toggleRef,
}) {
  const { pathname } = useLocation();
  const sidebarRef = useRef(null);
  const firstLinkRef = useRef(null);
  const wasMobileOpen = useRef(false);

  useEffect(() => {
    if (isMobile && !mobileOpen && sidebarRef.current) {
      sidebarRef.current.inert = true;
    } else if (sidebarRef.current) {
      sidebarRef.current.inert = false;
    }
  }, [isMobile, mobileOpen]);

  useEffect(() => {
    if (!isMobile) return undefined;
    if (!mobileOpen) {
      if (wasMobileOpen.current) toggleRef.current?.focus();
      wasMobileOpen.current = false;
      return undefined;
    }

    wasMobileOpen.current = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    firstLinkRef.current?.focus();

    const getFocusable = () => Array.from(
      sidebarRef.current?.querySelectorAll('a[href], button:not([disabled])') ?? [],
    ).filter((node) => !node.hasAttribute('inert'));

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseMobile();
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
  }, [isMobile, mobileOpen, onCloseMobile, toggleRef]);

  return (
    <aside
      id="app-sidebar"
      ref={sidebarRef}
      className={`app-sidebar ${mobileOpen ? 'app-sidebar--open' : ''} ${collapsed ? 'app-sidebar--collapsed' : ''}`.trim()}
      aria-label="Sidebar navigation"
      data-pathname={pathname}
    >
      <div className="app-sidebar__head">
        <Logo compact={collapsed && !isMobile} />
        <IconButton
          className="app-sidebar__mobile-close"
          label="Close navigation sidebar"
          onClick={onCloseMobile}
        >
          <X size={20} aria-hidden="true" />
        </IconButton>
      </div>

      <nav className="app-nav" aria-label="Primary navigation">
        <ul className="app-nav__list">
          {SIDEBAR_NAV_ITEMS.map((item, index) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  ref={index === 0 ? firstLinkRef : undefined}
                  to={item.to}
                  end={item.end}
                  onClick={isMobile ? onCloseMobile : undefined}
                  title={collapsed ? item.label : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  className={({ isActive }) => `app-nav__link ${isActive ? 'app-nav__link--active' : ''}`.trim()}
                >
                  <span className="app-nav__index" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <Icon size={19} aria-hidden="true" className="app-nav__icon" />
                  <span className="app-nav__label">{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <p className="app-sidebar__note">Local-first · stored on this device</p>
      <div className="app-sidebar__foot">
        <ThemeToggle />
        <IconButton
          className="app-sidebar__collapse"
          label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-pressed={collapsed}
          onClick={onToggleCollapse}
        >
          {collapsed ? <PanelLeftOpen size={19} aria-hidden="true" /> : <PanelLeftClose size={19} aria-hidden="true" />}
        </IconButton>
      </div>
    </aside>
  );
}
