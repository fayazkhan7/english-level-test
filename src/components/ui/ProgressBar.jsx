export function ProgressBar({ value = 0, label, srLabel, className = '', max = 100 }) {
  const clamped = Math.max(0, Math.min(max, value));
  const percent = max === 0 ? 0 : (clamped / max) * 100;
  return (
    <div className={`progress ${className}`.trim()}>
      {label ? <div className="progress__label"><span>{label}</span><span>{Math.round(percent)}%</span></div> : null}
      <div
        className="progress__track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={clamped}
        aria-label={srLabel ?? label ?? 'Progress'}
      >
        <div className="progress__bar" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}