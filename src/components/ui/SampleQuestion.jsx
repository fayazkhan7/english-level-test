import { useState } from 'react';
import { CheckCircle2, Lightbulb, RotateCcw, Save, XCircle } from 'lucide-react';
import { Button } from './Button.jsx';

const SAMPLE_OPTIONS = [
  'She has been working here since 2019.',
  'She is working here since 2019.',
  'She works here since 2019.',
  'She worked here since 2019.',
];
const SAMPLE_CORRECT = 0;

/**
 * A labelled sample item kept separate from the exam bank. It demonstrates
 * the select -> "Answer saved" -> "Show answer" flow without affecting any
 * scoring, storage, or exam data.
 */
export function SampleQuestion() {
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);

  const isCorrect = revealed && selected === SAMPLE_CORRECT;

  const reset = () => {
    setSelected(null);
    setRevealed(false);
  };

  return (
    <div className="sample-card">
      <div className="sample-card__top">
        <span className="sample-card__marker">Sample · not in the test</span>
        <span className="badge badge--soft">B1 · Grammar</span>
      </div>

      <p className="sample-card__prompt" id="sample-question-prompt">
        Choose the sentence that is written correctly.
      </p>

      <div className="sample-card__options" role="radiogroup" aria-labelledby="sample-question-prompt">
        {SAMPLE_OPTIONS.map((option, index) => {
          const isSelected = selected === index;
          let stateClass = '';
          if (revealed && index === SAMPLE_CORRECT) stateClass = 'sample-option--correct';
          else if (revealed && isSelected) stateClass = 'sample-option--wrong';
          else if (isSelected) stateClass = 'sample-option--selected';
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={revealed}
              className={`sample-option ${stateClass}`.trim()}
              onClick={() => setSelected(index)}
            >
              <span className="sample-option__letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span>
              <span>{option}</span>
            </button>
          );
        })}
      </div>

      <div className="sample-card__actions">
        {!revealed ? (
          <Button onClick={() => setRevealed(true)} disabled={selected === null}>
            Show answer
          </Button>
        ) : (
          <Button variant="secondary" onClick={reset}>
            <RotateCcw size={16} aria-hidden="true" />
            Try again
          </Button>
        )}
        {selected !== null && !revealed ? (
          <span className="sample-card__status" role="status">
            <Save size={16} aria-hidden="true" />
            Answer saved
          </span>
        ) : null}
      </div>

      {revealed ? (
        <div
          className={`sample-card__feedback ${isCorrect ? 'sample-card__feedback--correct' : 'sample-card__feedback--wrong'}`}
          role="status"
        >
          {isCorrect ? <CheckCircle2 size={18} aria-hidden="true" /> : <XCircle size={18} aria-hidden="true" />}
          <div>
            <strong>{isCorrect ? 'Correct.' : 'Not quite.'} The answer is A.</strong>
            <span>
              Present perfect continuous (“has been working”) pairs with “since” to show an action that started
              in the past and continues now. The other options use a present or past tense that does not fit “since 2019”.
            </span>
          </div>
        </div>
      ) : selected !== null ? (
        <p className="sample-card__hint">
          <Lightbulb size={16} aria-hidden="true" />
          Your choice is saved in this demo only. Select “Show answer” to see the explanation.
        </p>
      ) : (
        <p className="sample-card__hint">
          <Lightbulb size={16} aria-hidden="true" />
          Pick an option to try the exam interaction. Nothing is scored or stored.
        </p>
      )}
    </div>
  );
}
