import { LEVEL_INFO, LEVELS, QUESTION_COUNTS } from '../../engine/constants.js';

const MAX_COUNT = Math.max(...LEVELS.map((level) => QUESTION_COUNTS[level]));

export function LevelScale({ showCounts = false, large = false, activeLevel, label }) {
  return (
    <ol
      className={`level-scale ${large ? 'level-scale--large' : ''}`.trim()}
      aria-label={label ?? 'CEFR levels from A1 to C2'}
    >
      {LEVELS.map((level) => {
        const count = QUESTION_COUNTS[level];
        const ratio = showCounts ? count / MAX_COUNT : 1;
        return (
          <li
            key={level}
            className={`level-scale__step level-scale__step--${level.toLowerCase()} ${
              activeLevel === level ? 'is-active' : ''
            }`.trim()}
            style={{ '--level-ratio': ratio.toFixed(4) }}
            data-count={showCounts ? count : undefined}
            aria-label={`${level} ${LEVEL_INFO[level].name}${showCounts ? `: ${count} questions` : ''}`}
          >
            <span className="level-scale__bar" aria-hidden="true" />
            <span className="level-scale__label">
              <strong>{level}</strong>
              {showCounts ? <span className="level-scale__count">{count}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
