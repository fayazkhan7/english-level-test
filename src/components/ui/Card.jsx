import { forwardRef } from 'react';

export const Card = forwardRef(function Card(
  { as: Tag = 'section', className = '', children, ...rest },
  ref,
) {
  return (
    <Tag ref={ref} className={`card ${className}`.trim()} {...rest}>
      {children}
    </Tag>
  );
});

export function CardHeader({ icon: Icon, title, description, actions, className = '' }) {
  return (
    <div className={`card-header ${className}`.trim()}>
      <div className="card-header__main">
        {Icon ? <div className="card-header__icon"><Icon size={20} aria-hidden="true" /></div> : null}
        <div>
          <h3 className="card-header__title">{title}</h3>
          {description ? <p className="card-header__description">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="card-header__actions">{actions}</div> : null}
    </div>
  );
}
