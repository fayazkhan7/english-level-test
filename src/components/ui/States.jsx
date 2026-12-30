import { AlertTriangle, CircleAlert, Compass } from 'lucide-react';
import { Button } from './Button.jsx';

export function EmptyState({ title, description, action, icon: Icon = Compass, compact = false, headingLevel = 3 }) {
  const Heading = `h${headingLevel}`;
  return (
    <div className={`empty-state ${compact ? 'empty-state--compact' : ''}`}>
      <div className="empty-state__icon" aria-hidden="true">
        <Icon size={28} />
      </div>
      <Heading>{title}</Heading>
      {description ? <p>{description}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', description, action, onRetry, headingLevel = 2 }) {
  const Heading = `h${headingLevel}`;
  return (
    <div className="error-state" role="alert">
      <div className="error-state__icon" aria-hidden="true">
        <AlertTriangle size={28} />
      </div>
      <Heading>{title}</Heading>
      {description ? <p>{description}</p> : null}
      <div className="error-state__actions">
        {onRetry ? <Button variant="secondary" onClick={onRetry}>Try again</Button> : null}
        {action}
      </div>
    </div>
  );
}

export function LoadingState({ title = 'Loading', description = 'Please wait a moment.', rows = 3, headingLevel = 2 }) {
  const Heading = `h${headingLevel}`;
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <div className="loading-state__spinner" aria-hidden="true" />
      <Heading>{title}</Heading>
      {description ? <p>{description}</p> : null}
      <div className="loading-state__skeleton" aria-hidden="true">
        {Array.from({ length: rows }).map((_, index) => <span key={index} />)}
      </div>
    </div>
  );
}

export function InlineNotice({ tone = 'info', children }) {
  const Icon = tone === 'warning' ? AlertTriangle : tone === 'error' ? CircleAlert : null;
  return (
    <div className={`inline-notice inline-notice--${tone}`} role={tone === 'error' ? 'alert' : 'note'}>
      {Icon ? <Icon size={18} aria-hidden="true" /> : null}
      <span>{children}</span>
    </div>
  );
}