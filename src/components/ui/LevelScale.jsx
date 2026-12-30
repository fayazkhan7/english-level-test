import { LEVEL_INFO, LEVELS, QUESTION_COUNTS } from '../../engine/constants.js';

export function LevelScale({ showCounts = false, large = false, activeLevel, label }) {
  return (
    <ol
      className={`level-scale ${large ? 'level-scale--large' : ''}`.trim()}
      aria-label={label ?? 'CEFR levels from A1 to C2'}
    >
      {LEVELS.map((level, index) => (
        <li
          key={level}
          className={`level-scale__step level-scale__step--${level.toLowerCase()} ${
            activeLevel === level ? 'is-active' : ''
          }`.trim()}
          style={{ '--step': index }}
          aria-label={`${level} ${LEVEL_INFO[level].name}${showCounts ? `: ${QUESTION_COUNTS[level]} questions` : ''}`}
        >
          <span className="level-scale__bar" aria-hidden="true" />
          <span className="level-scale__label">
            <strong>{level}</strong>
            {showCounts ? <span className="level-scale__count">{QUESTION_COUNTS[level]}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
