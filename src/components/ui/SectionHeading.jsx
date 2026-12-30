export function SectionHeading({ eyebrow, title, description, align = 'left', children, id }) {
  return (
    <div className={`section-heading section-heading--${align}`} id={id}>
      <div className="section-heading__main">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h2>{title}</h2>
        {description ? <p className="section-heading__description">{description}</p> : null}
      </div>
      {children ? <div className="section-heading__actions">{children}</div> : null}
    </div>
  );
}