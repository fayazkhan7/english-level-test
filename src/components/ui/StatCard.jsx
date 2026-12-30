export function StatCard({ label, value, hint, icon: Icon, tone = 'neutral' }) {
  return (
    <div className={`stat-card stat-card--${tone}`}>
      <div className="stat-card__top">
        <span className="stat-card__label">{label}</span>
        {Icon ? <Icon size={18} aria-hidden="true" className="stat-card__icon" /> : null}
      </div>
      <div className="stat-card__value">{value}</div>
      {hint ? <p className="stat-card__hint">{hint}</p> : null}
    </div>
  );
}
