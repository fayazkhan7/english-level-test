import { LEVEL_INFO } from '../../engine/constants.js';

const SIZES = {
  sm: 'badge--sm',
  md: '',
  lg: 'badge--lg',
};

export function Badge({ children, tone = 'neutral', size = 'md', className = '' }) {
  return (
    <span className={`badge badge--${tone} ${SIZES[size] ?? ''} ${className}`.trim()}>
      {children}
    </span>
  );
}

export function LevelBadge({ level, size = 'md', showName = false, className = '' }) {
  const safeLevel = LEVEL_INFO[level] ? level : 'A1';
  const info = LEVEL_INFO[safeLevel];
  return (
    <span
      className={`level-badge level-badge--${safeLevel.toLowerCase()} ${SIZES[size] ?? ''} ${className}`.trim()}
      data-level={safeLevel}
    >
      <span className="level-badge__letter">{safeLevel}</span>
      {showName ? <span className="level-badge__name">{info.name}</span> : null}
    </span>
  );
}
