import { cn } from '../../utils/cn.js';

export function PageIntro({ eyebrow, title, description, children, actions, aside }) {
  const actionContent = actions ?? children;
  return (
    <section className="page-intro">
      <div className={cn('container page-intro__inner', aside && 'page-intro__inner--with-aside')}>
        <div className="page-intro__content">
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h1>{title}</h1>
          {description ? <p className="page-intro__description">{description}</p> : null}
          {actionContent ? <div className="page-intro__actions">{actionContent}</div> : null}
        </div>
        {aside ? <div className="page-intro__aside">{aside}</div> : null}
      </div>
    </section>
  );
}
