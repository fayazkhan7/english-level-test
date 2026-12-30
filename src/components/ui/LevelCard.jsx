import { Link } from 'react-router-dom';
import { ArrowUpRight, Check } from 'lucide-react';
import { CEFR_DETAILS } from '../../data/cefrDetails.js';
import { LEVEL_INFO } from '../../engine/constants.js';
import { LevelBadge } from './Badge.jsx';

export function LevelCard({ level, expanded = false, to = '/cefr', showExamples = true, showLink = true }) {
  const detail = CEFR_DETAILS[level] ?? CEFR_DETAILS.A1;
  const info = LEVEL_INFO[level] ?? LEVEL_INFO.A1;
  const safeLevel = LEVEL_INFO[level] ? level : 'A1';

  return (
    <article
      className={`level-card level-card--${safeLevel.toLowerCase()} ${expanded ? 'level-card--expanded' : ''}`.trim()}
      style={{ '--level-color': `var(--level-${safeLevel.toLowerCase()})` }}
      aria-label={`${safeLevel} ${info.name}`}
    >
      <header className="level-card__header">
        <LevelBadge level={safeLevel} showName />
        <span className="level-card__tagline">{detail.tagline}</span>
      </header>

      <p className="level-card__description">{detail.description}</p>

      <div className="level-card__abilities">
        <div className="level-card__ability">
          <h4>Grammar</h4>
          <ul>{detail.grammar.slice(0, expanded ? detail.grammar.length : 2).map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
        <div className="level-card__ability">
          <h4>Vocabulary</h4>
          <ul>{detail.vocabulary.slice(0, expanded ? detail.vocabulary.length : 2).map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      </div>

      {expanded ? (
        <>
          <div className="level-card__ability">
            <h4>Communication</h4>
            <ul>{detail.communication.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
          {showExamples ? (
            <div className="level-card__ability">
              <h4>Example capabilities</h4>
              <ul>{detail.examples.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
          ) : null}
        </>
      ) : (
        <ul className="level-card__examples">
          {detail.examples.slice(0, 2).map((item) => (
            <li key={item}><Check size={14} className="level-card__check" aria-hidden="true" />{item}</li>
          ))}
        </ul>
      )}

      {showLink ? (
        <Link to={to} className="level-card__link">
          Explore {safeLevel}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      ) : null}
    </article>
  );
}
