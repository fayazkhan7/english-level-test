import { Link } from 'react-router-dom';

export function LogoMark({ size = 36, className = '' }) {
  return (
    <span className={`lingua-logo__mark ${className}`.trim()} aria-hidden="true">
      <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" focusable="false">
        <rect width="40" height="40" rx="11" fill="currentColor" />
        <path
          d="M9.5 13.5c0-2.2 1.8-4 4-4h13c2.2 0 4 1.8 4 4v7.5c0 2.2-1.8 4-4 4h-7.2L13 30.5V25h.5c.1 0-4 0-4-4v-7.5Z"
          fill="none"
          stroke="var(--color-on-accent)"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M15.5 17.5v2.5M20 13.8v9.4M24.5 15.8v5.8"
          stroke="var(--color-on-accent)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function Logo({ to = '/', compact = false, label = 'Lingua home' }) {
  return (
    <Link to={to} className="logo lingua-logo" aria-label={label}>
      <LogoMark size={36} />
      {!compact ? (
        <span className="logo__text lingua-logo__text">
          <span className="logo__name lingua-logo__name">Lingua</span>
          <span className="logo__byline lingua-logo__byline">English assessment</span>
        </span>
      ) : null}
    </Link>
  );
}
