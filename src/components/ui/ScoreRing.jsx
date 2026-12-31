export function ScoreRing({ value = 0, size = 180, stroke = 14, label, children, className = '' }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = circumference - (clamped / 100) * circumference;
  const tone = clamped >= 70 ? 'var(--score-high)' : clamped >= 40 ? 'var(--score-mid)' : 'var(--score-low)';

  return (
    <div
      className={`score-ring ${className}`.trim()}
      style={{
        '--ring-size': `${size}px`,
        '--ring-stroke': `${stroke}px`,
        '--ring-color': tone,
      }}
      role="img"
      aria-label={label ?? `Score ${Math.round(clamped)} percent`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          className="score-ring__track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
        />
        <circle
          className="score-ring__bar"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ '--ring-start': circumference, '--ring-target': offset }}
        />
      </svg>
      <div className="score-ring__content">
        {children}
      </div>
    </div>
  );
}
