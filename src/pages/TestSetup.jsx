import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Clock3,
  History,
  ListChecks,
  ShieldCheck,
  Target,
  TimerReset,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { SectionHeading } from '../components/ui/SectionHeading.jsx';
import { LevelBadge } from '../components/ui/Badge.jsx';
import { LevelScale } from '../components/ui/LevelScale.jsx';
import { PageIntro } from '../components/ui/PageIntro.jsx';
import { InlineNotice } from '../components/ui/States.jsx';
import {
  ESTIMATED_EXAM_MINUTES,
  QUESTION_TIME_RANGE_LABEL,
  QUESTION_TIME_SCHEDULE_LABEL,
  STAGES,
  STAGE_INFO,
  TOTAL_QUESTIONS,
  VERSION_COUNT,
  getTimerMultiplier,
} from '../engine/constants.js';
import { createAttempt } from '../engine/examinationEngine.js';
import {
  getAttemptVersions,
  loadDraft,
  loadHistory,
  loadLastResult,
  recordAttemptVersion,
  saveDraft,
} from '../services/storageService.js';
import { useSettings } from '../settings/SettingsProvider.jsx';

const VERSION_LABELS = Array.from({ length: VERSION_COUNT }, (_, index) => `Version ${index + 1}`);

export default function TestSetup() {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const timerMode = settings.timerMode;
  const multiplier = getTimerMultiplier(timerMode);
  const timerSchedule = STAGES
    .map((stage) => `${STAGE_INFO[stage].seconds * multiplier}s ${STAGE_INFO[stage].label.toLowerCase()}`)
    .join(' · ');
  const [version, setVersion] = useState(1);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const lastResult = loadLastResult();
  const attempts = getAttemptVersions();
  const draft = loadDraft();

  const handleStart = async () => {
    setError('');
    setSubmitting(true);
    try {
      const { createExam } = await import('../engine/examBuilder.js');
      const rotation = attempts[version] ?? 0;
      const recentIds = new Set(
        loadHistory()
          .slice(0, 3)
          .flatMap((entry) => (entry.perQuestion ?? []).map((item) => item.questionId).filter(Boolean)),
      );
      const exam = createExam({
        version,
        seed: `${version}:${rotation}`,
        excludeIds: recentIds,
        timerMode,
      });
      const attempt = createAttempt(exam);
      const saved = saveDraft(attempt);
      if (!saved) {
        setError('Your browser blocked local storage, so the exam cannot be resumed. Allow site data and try again.');
        return;
      }
      recordAttemptVersion(version);
      navigate('/exam', { replace: true });
    } catch (startError) {
      setError(startError.message || 'The exam could not be created. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page">
      <PageIntro
        eyebrow="Start English Test"
        title="Begin your 50-question assessment"
        description={`Choose one of ${VERSION_COUNT} test versions. Each draws 50 single-sentence questions across all six CEFR levels, ordered from basic to hard with ${QUESTION_TIME_RANGE_LABEL} per question under the standard timer.`}
        aside={
          <div className="staircase-panel">
            <div className="staircase-panel__head">
              <span className="staircase-panel__title">Fixed question distribution</span>
              <span className="staircase-panel__meta">{TOTAL_QUESTIONS} items</span>
            </div>
            <LevelScale showCounts label="Questions per CEFR level" />
            <p className="staircase-panel__note">
              Each level needs at least 5 answered items and 70% accuracy, with all lower levels mastered first.
            </p>
          </div>
        }
      />

      <div className="container page-sections">
        {draft ? (
          <InlineNotice tone="warning">
            Starting a new test replaces your unfinished draft. You can resume the current attempt from the Dashboard or Exam instead.
          </InlineNotice>
        ) : null}

        {lastResult ? (
          <div className="setup-latest">
            <div>
              <p className="eyebrow">Your latest result</p>
              <div className="setup-latest__meta">
                <LevelBadge level={lastResult.estimatedLevel} showName />
                <span>{Number(lastResult.percentage ?? 0).toFixed(1)}% accuracy</span>
                <span>{new Date(lastResult.submittedAt).toLocaleDateString()}</span>
              </div>
            </div>
            <div className="button-row">
              <Button size="sm" variant="secondary" to={`/results/${lastResult.id}`}>
                <History size={16} aria-hidden="true" />
                Review result
              </Button>
              <Button size="sm" variant="ghost" to="/results">View all results</Button>
            </div>
          </div>
        ) : null}

        <div className="setup-layout">
          <div className="setup-main">
            <section className="setup-block" aria-labelledby="setup-format-heading">
              <div className="setup-block__head">
                <p className="eyebrow">Test format</p>
                <h2 id="setup-format-heading">What you will answer</h2>
                <p>
                  Every test has the same structure and difficulty distribution, drawn from an active bank of
                  more than 500 questions.
                </p>
              </div>
              <ul className="check-list">
                <li>
                  <ListChecks size={18} aria-hidden="true" />
                  <span>
                    <strong>50 single-sentence questions</strong>
                    Eight A1, eight A2, nine B1, nine B2, eight C1, and eight C2 items.
                  </span>
                </li>
                <li>
                  <Clock3 size={18} aria-hidden="true" />
                  <span>
                    <strong>{timerSchedule}</strong>
                    The test starts with basic questions, then moves to medium and hard. The timer starts when a question appears and keeps running while you navigate.
                  </span>
                </li>
                <li>
                  <Target size={18} aria-hidden="true" />
                  <span>
                    <strong>Four options, one correct answer</strong>
                    Explanations for every question appear in the review after submission.
                  </span>
                </li>
                <li>
                  <BadgeCheck size={18} aria-hidden="true" />
                  <span>
                    <strong>{VERSION_COUNT} versions</strong>
                    Different item combinations reduce memorisation and encourage genuine ability.
                  </span>
                </li>
              </ul>
            </section>

            <section className="setup-block" aria-labelledby="setup-version-heading">
              <div className="setup-block__head">
                <p className="eyebrow">Version</p>
                <h2 id="setup-version-heading">Choose a test version</h2>
                <p>Versions are generated deterministically, so a repeated attempt gets a fresh combination.</p>
              </div>
              <div className="version-grid" role="group" aria-label="Choose a test version">
                {VERSION_LABELS.map((label, index) => {
                  const active = version === index + 1;
                  return (
                    <button
                      key={label}
                      type="button"
                      className={`version-card ${active ? 'version-card--active' : ''}`.trim()}
                      aria-pressed={active}
                      onClick={() => setVersion(index + 1)}
                    >
                      <span className="version-card__number">{String(index + 1).padStart(2, '0')}</span>
                      <span className="version-card__label">{label}</span>
                      {active ? <BadgeCheck size={18} className="version-card__check" aria-hidden="true" /> : null}
                    </button>
                  );
                })}
              </div>
              {error ? <InlineNotice tone="error">{error}</InlineNotice> : null}
            </section>

            <section className="setup-block" aria-labelledby="setup-rules-heading">
              <div className="setup-block__head">
                <p className="eyebrow">Rules</p>
                <h2 id="setup-rules-heading">Test rules</h2>
              </div>
              <ul className="check-list">
                <li><ShieldCheck size={18} aria-hidden="true" /> One question at a time, with a visible countdown timer.</li>
                <li><TimerReset size={18} aria-hidden="true" /> Time does not pause when you move between questions.</li>
                <li><Target size={18} aria-hidden="true" /> Unanswered questions are never counted as correct and are excluded from accuracy.</li>
                <li><BadgeCheck size={18} aria-hidden="true" /> Correct answers are revealed only after you submit.</li>
                <li><History size={18} aria-hidden="true" /> Results are saved locally; no account or server is used.</li>
              </ul>
            </section>

            <InlineNotice tone="info">
              This is a 50-question assessment of grammar, vocabulary, sentence structure, and comprehension.
              It provides a provisional CEFR estimate and an indicative IELTS range, not an official certification.
            </InlineNotice>
          </div>

          <aside className="setup-aside" aria-label="Start test">
            <div className="setup-sticky">
              <div className="setup-summary">
                <div>
                  <p className="eyebrow">Ready when you are</p>
                  <h2>Version {version}</h2>
                </div>
                <dl className="setup-summary__facts">
                  <div>
                    <dt>Questions</dt>
                    <dd>{TOTAL_QUESTIONS}</dd>
                  </div>
                  <div>
                    <dt>Timer mode</dt>
                    <dd>{timerMode === 'extended' ? 'Extended (2×)' : 'Standard'}</dd>
                  </div>
                  <div>
                    <dt>Time schedule</dt>
                    <dd>{timerSchedule}</dd>
                  </div>
                  <div>
                    <dt>Estimated time</dt>
                    <dd>{timerMode === 'extended' ? ESTIMATED_EXAM_MINUTES * 2 : ESTIMATED_EXAM_MINUTES} minutes</dd>
                  </div>
                </dl>
                <Button onClick={handleStart} loading={submitting} fullWidth size="lg">
                  {submitting ? 'Starting test…' : 'Start test'}
                  {!submitting ? <ArrowRight size={18} aria-hidden="true" /> : null}
                </Button>
                <p className="setup-summary__note">
                  Estimated time is based on the full limit. Timer preferences can be changed in Settings before starting.
                </p>
              </div>
            </div>
          </aside>
        </div>

        <section className="setup-support" aria-label="Scoring and timing">
          <div className="setup-block">
            <SectionHeading
              eyebrow="Scoring"
              title="How scoring works"
              description="Overall accuracy is correct ÷ answered. A level is mastered with at least 5 answered items at 70% accuracy, and lower levels must be mastered before a higher level is awarded."
            />
            <Button variant="ghost" to="/about#scoring">
              Read the methodology
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>

          <InlineNotice tone="info">
            Running out of time is part of the assessment. When the timer reaches zero, the question is
            recorded as unanswered and the exam moves on automatically.
          </InlineNotice>
        </section>
      </div>
    </div>
  );
}
