import { useEffect, useState } from 'react';
import { useBlocker, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  GitCompareArrows,
  ListChecks,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Badge, LevelBadge } from '../components/ui/Badge.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ProgressBar } from '../components/ui/ProgressBar.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useCountdown } from '../hooks/useCountdown.js';
import { useExamSession } from '../hooks/useExamSession.js';
import { loadDraft, loadLastResult, saveHistoryEntry, saveLastResult, clearDraft } from '../services/storageService.js';
import {
  CATEGORY_INFO,
  QUESTION_TIME_RANGE_LABEL,
  QUESTION_TIME_SCHEDULE_LABEL,
  STAGE_INFO,
  TYPE_INFO,
  getStageForLevel,
} from '../engine/constants.js';
import { ThemeToggle } from '../components/ui/ThemeToggle.jsx';
import { LogoMark } from '../components/brand/Logo.jsx';
import { createResultId } from '../utils/id.js';

function HighlightedText({ text, highlight }) {
  if (!highlight) return text;
  const index = text.indexOf(highlight);
  if (index === -1) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark>{highlight}</mark>
      {text.slice(index + highlight.length)}
    </>
  );
}

function NoExam() {
  const lastResult = loadLastResult();

  return (
    <div className="exam-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <main id="main-content" className="container exam-restoring">
        <EmptyState
          icon={ListChecks}
          headingLevel={1}
          title="No active examination"
          description="Start a fresh 50-question assessment, or review a previous result from your local history."
          action={
            <div className="button-row">
              <Button to="/test">Start a test</Button>
              {lastResult?.id ? <Button variant="secondary" to={`/results/${lastResult.id}`}>View last result</Button> : null}
            </div>
          }
        />
      </main>
    </div>
  );
}

function ExamSession({ initialAttempt }) {
  const navigate = useNavigate();
  const [mapOpen, setMapOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const {
    attempt,
    current,
    answer,
    goTo,
    next,
    previous,
    expire,
    submit,
  } = useExamSession(initialAttempt);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => (
    attempt.status === 'in-progress' && currentLocation.pathname !== nextLocation.pathname
  ));

  const total = attempt.questions.length;
  const currentIndex = attempt.currentIndex;
  const answeredCount = attempt.questions.filter((question) => question.answered).length;
  const submitted = attempt.status === 'submitted';
  const currentQuestion = current;

  const remaining = useCountdown({
    deadline: currentQuestion?.deadline ?? null,
    active: !submitted,
    onExpire: expire,
    resetKey: currentIndex,
  });
  const seconds = Math.ceil(remaining / 1000);

  useEffect(() => {
    if (seconds === 10 || seconds === 5 || seconds === 0) {
      setAnnouncement(`${seconds} seconds remaining`);
    }
  }, [seconds]);

  useEffect(() => {
    if (attempt.status !== 'submitted' || !attempt.result?.id) return undefined;
    saveHistoryEntry(attempt.result);
    saveLastResult(attempt.result);
    clearDraft();
    navigate(`/results/${attempt.result.id}`, { replace: true });
    return undefined;
  }, [attempt.status, attempt.result, navigate]);

  useEffect(() => {
    if (submitted) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [submitted]);

  if (!currentQuestion) {
    return (
      <div className="exam-shell">
        <a className="skip-link" href="#main-content">Skip to main content</a>
        <main id="main-content" className="container exam-restoring">
          <ErrorState
            headingLevel={1}
            title="This examination is unavailable"
            description="The exam data could not be loaded. Start a new test to continue."
            action={<Button to="/test">Start a new test</Button>}
          />
        </main>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="exam-shell">
        <a className="skip-link" href="#main-content">Skip to main content</a>
        <main id="main-content" className="container exam-restoring">
          <LoadingState
            headingLevel={1}
            title="Preparing your Lingua result"
            description="Calculating your score, CEFR estimate, indicative IELTS range, and personalised recommendations."
          />
        </main>
      </div>
    );
  }

  const progressValue = ((currentIndex + (currentQuestion.answered ? 1 : 0)) / total) * 100;
  const isLast = currentIndex === total - 1;
  const urgent = seconds <= 5 && seconds > 0;
  const currentStage = currentQuestion.stage ?? getStageForLevel(currentQuestion.level);
  const currentTimeLimitSeconds = Math.round((currentQuestion.timeLimitMs ?? STAGE_INFO[currentStage].timeMs) / 1000);

  const handleSubmit = () => {
    submit(createResultId());
    setSubmitOpen(false);
  };

  const jumpTo = (index) => {
    goTo(index);
    setMapOpen(false);
  };

  return (
    <div className="exam-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="exam-topbar">
        <div className="container exam-topbar__inner">
          <div className="exam-brand">
            <span className="exam-brand__mark" aria-hidden="true">
              <LogoMark size={32} />
            </span>
            <span className="exam-brand__text">
              <strong>Lingua</strong>
              <small>Assessment in progress</small>
            </span>
          </div>

          <div className="exam-topbar__right">
            <ThemeToggle />
            <div
              className={`exam-timer ${urgent ? 'exam-timer--urgent' : ''}`.trim()}
              role="timer"
              aria-label={`Time remaining: ${seconds} of ${currentTimeLimitSeconds} seconds`}
            >
              <Clock3 size={18} aria-hidden="true" />
              <span className="exam-timer__time">{seconds}</span>
              <span className="exam-timer__unit">/ {currentTimeLimitSeconds}s</span>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setSubmitOpen(true)}>
              Submit exam
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content" className="exam-content">
        <div className="container exam-progress">
          <div className="exam-progress__row">
            <p className="exam-progress__position">
              Question <strong>{currentIndex + 1}</strong> of {total}
            </p>
            <p className="exam-progress__answered">{answeredCount} answered</p>
            <button type="button" className="text-button" onClick={() => setMapOpen(true)}>
              <ListChecks size={16} aria-hidden="true" />
              Question map
            </button>
          </div>
          <ProgressBar value={progressValue} srLabel="Exam progress" />
        </div>

        <div className="container exam-main">
          <h1 className="sr-only">Lingua English test, question {currentIndex + 1} of {total}</h1>
          <span className="sr-only" role="status" aria-live="polite">{announcement}</span>

          <article key={currentQuestion.id} className="question-card" aria-labelledby="current-question">
            <div className="question-card__meta">
              <span className="panel-label">Question {currentIndex + 1} / {total}</span>
              <LevelBadge level={currentQuestion.level} showName />
              <Badge tone="info">{STAGE_INFO[currentStage].label} · {currentTimeLimitSeconds}s</Badge>
              <Badge>{CATEGORY_INFO[currentQuestion.category].label}</Badge>
              <Badge tone="info">{TYPE_INFO[currentQuestion.type].label}</Badge>
              <Badge tone="soft">
                {currentQuestion.difficulty.charAt(0).toUpperCase() + currentQuestion.difficulty.slice(1)} difficulty
              </Badge>
            </div>

            {currentQuestion.passage ? (
              <div className="passage-panel">
                <p className="panel-label">Passage</p>
                <p className="passage-panel__text">{currentQuestion.passage}</p>
              </div>
            ) : null}

            {currentQuestion.comparison ? (
              <div className="comparison-panel">
                <div className="comparison-panel__header">
                  <GitCompareArrows size={18} aria-hidden="true" />
                  <span>Sentence comparison</span>
                  <strong>{currentQuestion.comparison.focus}</strong>
                </div>
                <div className="comparison-sentences">
                  <div className="comparison-sentence">
                    <span className="comparison-sentence__key">A</span>
                    <p><HighlightedText text={currentQuestion.comparison.sentenceA} highlight={currentQuestion.comparison.changedA} /></p>
                  </div>
                  <div className="comparison-sentence">
                    <span className="comparison-sentence__key">B</span>
                    <p><HighlightedText text={currentQuestion.comparison.sentenceB} highlight={currentQuestion.comparison.changedB} /></p>
                  </div>
                </div>
                <p className="comparison-panel__hint">Compare the highlighted parts, then choose the main difference.</p>
              </div>
            ) : null}

            <h2 id="current-question" className="question-text">{currentQuestion.question}</h2>

            <fieldset className="options">
              <legend className="sr-only">Choose one answer</legend>
              {currentQuestion.options.map((option, optionIndex) => {
                const isSelected = currentQuestion.selectedIndex === optionIndex;
                return (
                  <label
                    key={optionIndex}
                    style={{ '--option-index': optionIndex }}
                    className={`option ${isSelected ? 'option--selected' : ''}`.trim()}
                  >
                    <input
                      type="radio"
                      name={`answer-${currentQuestion.id}`}
                      value={optionIndex}
                      checked={isSelected}
                      onChange={() => answer(currentIndex, optionIndex)}
                    />
                    <span className="option__letter" aria-hidden="true">{String.fromCharCode(65 + optionIndex)}</span>
                    <span className="option__text">{option}</span>
                    {isSelected ? <CheckCircle2 size={20} className="option__check" aria-hidden="true" /> : null}
                  </label>
                );
              })}
            </fieldset>

            <div className="question-card__footer">
              <Button variant="secondary" onClick={previous} disabled={currentIndex === 0}>
                <span aria-hidden="true">←</span> Previous
              </Button>
              <p className="question-card__hint">
                {currentQuestion.answered ? 'Answer saved. You can change it while the timer is running.' : 'Select an answer to save it.'}
                {' '}The timer continues until time runs out.
              </p>
              <Button onClick={isLast ? () => setSubmitOpen(true) : next}>
                {isLast ? 'Submit exam' : 'Next question'}
                <ArrowRight size={18} aria-hidden="true" />
              </Button>
            </div>
          </article>

          <div className="exam-main__footnotes">
            <span><Clock3 size={15} aria-hidden="true" /> {QUESTION_TIME_SCHEDULE_LABEL}</span>
            <span>Basic → medium → hard · {QUESTION_TIME_RANGE_LABEL} per question</span>
            <span>No pausing: time continues while you navigate</span>
            <span>Answers are saved locally</span>
          </div>
        </div>
      </main>

      <Modal
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        title="Question map"
        description="Jump to any question. Each question keeps its own time limit."
        size="lg"
      >
        <div className="question-map">
          {attempt.questions.map((question, index) => {
            const isCurrent = index === currentIndex;
            const stateClass = isCurrent ? 'question-map__item--current' : question.answered ? 'question-map__item--answered' : 'question-map__item--open';
            return (
              <button
                key={question.id}
                type="button"
                className={`question-map__item ${stateClass}`.trim()}
                onClick={() => jumpTo(index)}
                aria-current={isCurrent ? 'true' : undefined}
                aria-label={`Go to question ${index + 1}${question.answered ? ', answered' : ', unanswered'}${isCurrent ? ', current' : ''}`}
              >
                {index + 1}
              </button>
            );
          })}
        </div>
        <div className="question-map__legend">
          <span><i className="question-map__legend-dot question-map__legend-dot--current" aria-hidden="true" /> Current</span>
          <span><i className="question-map__legend-dot question-map__legend-dot--answered" aria-hidden="true" /> Answered</span>
          <span><i className="question-map__legend-dot question-map__legend-dot--open" aria-hidden="true" /> Unanswered</span>
        </div>
      </Modal>

      <Modal
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        title="Submit this examination?"
        description={
          answeredCount === total
            ? 'All answers are in. Submitting will generate your results immediately.'
            : `${answeredCount} of ${total} answers are in. Unanswered questions stay unanswered, are not counted as correct, and are excluded from accuracy.`
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setSubmitOpen(false)}>Keep testing</Button>
            <Button onClick={handleSubmit}>Submit exam</Button>
          </>
        }
      >
        <div className="submit-summary">
          <div><span>Answered</span><strong>{answeredCount} / {total}</strong></div>
          <div><span>Unanswered</span><strong>{total - answeredCount}</strong></div>
          <div>
            <span>Time per question</span>
            <strong>
              {Math.round(STAGE_INFO.basic.timeMs * (attempt.timerMode === 'extended' ? 2 : 1) / 1000)}
              {' / '}
              {Math.round(STAGE_INFO.medium.timeMs * (attempt.timerMode === 'extended' ? 2 : 1) / 1000)}
              {' / '}
              {Math.round(STAGE_INFO.hard.timeMs * (attempt.timerMode === 'extended' ? 2 : 1) / 1000)} seconds
            </strong>
          </div>
        </div>
        <p className="submit-warning">
          <AlertTriangle size={18} aria-hidden="true" />
          Submitting ends the examination. You will not be able to change answers afterward.
        </p>
      </Modal>

      <Modal
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title="Leave this test?"
        description="Your answers are saved as a draft on this device, but the timer keeps running while you are away."
        footer={
          <>
            <Button variant="secondary" onClick={() => blocker.reset?.()}>Stay on test</Button>
            <Button variant="danger" onClick={() => blocker.proceed?.()}>Leave test</Button>
          </>
        }
      >
        <p>You can resume this attempt later from the Dashboard, as long as the draft remains in local storage.</p>
      </Modal>
    </div>
  );
}

export default function ExamPage() {
  const [draft] = useState(() => loadDraft());

  if (!draft) {
    return <NoExam />;
  }

  return <ExamSession key={draft.examId} initialAttempt={draft} />;
}
