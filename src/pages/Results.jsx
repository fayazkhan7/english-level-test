import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Compass,
  Database,
  Filter,
  Gauge,
  GitCompareArrows,
  History,
  Lightbulb,
  ListChecks,
  RotateCcw,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { Badge, LevelBadge } from '../components/ui/Badge.jsx';
import { ScoreRing } from '../components/ui/ScoreRing.jsx';
import { StatCard } from '../components/ui/StatCard.jsx';
import { ProgressBar } from '../components/ui/ProgressBar.jsx';
import { SectionHeading } from '../components/ui/SectionHeading.jsx';
import { EmptyState, ErrorState, InlineNotice } from '../components/ui/States.jsx';
import { HighlightedText } from '../components/ui/HighlightedText.jsx';
import { CountUp } from '../components/ui/CountUp.jsx';
import {
  CATEGORY_INFO,
  QUESTION_TIME_RANGE_LABEL,
  TYPE_INFO,
} from '../engine/constants.js';
import { loadHistory, loadLastResult } from '../services/storageService.js';
import { formatDate, formatDateTime, formatDuration } from '../utils/format.js';

const STATUS_LABELS = {
  correct: 'Correct',
  incorrect: 'Incorrect',
  unanswered: 'Unanswered',
};

function findResult(id) {
  const history = loadHistory();
  const found = history.find((entry) => entry.id === id);
  if (found) return found;
  const last = loadLastResult();
  return last && last.id === id ? last : null;
}

function confidenceTone(level) {
  if (level === 'high') return 'success';
  if (level === 'low' || level === 'insufficient') return 'warning';
  return 'info';
}

function RecommendationCard({ recommendation }) {
  const isLevel = recommendation.scope === 'level';
  const Icon = isLevel ? Target : recommendation.scope === 'category' ? Lightbulb : TrendingUp;
  return (
    <article className={`recommendation-card recommendation-card--${recommendation.priority}`}>
      <header className="recommendation-card__header">
        <span className="recommendation-card__icon"><Icon size={21} aria-hidden="true" /></span>
        <div>
          <div className="recommendation-card__meta">
            {isLevel && recommendation.level ? <LevelBadge level={recommendation.level} /> : null}
            {recommendation.category ? <Badge>{CATEGORY_INFO[recommendation.category]?.label ?? recommendation.category}</Badge> : null}
            <Badge tone={recommendation.priority === 'high' ? 'danger' : 'soft'}>
              {recommendation.priority}
            </Badge>
          </div>
          <h3>{recommendation.title}</h3>
        </div>
      </header>
      <p>{recommendation.detail}</p>
      <div className="recommendation-card__focus">
        {recommendation.focusAreas.map((area) => <span key={area}>{area}</span>)}
      </div>
      {typeof recommendation.accuracy === 'number' ? (
        <p className="recommendation-card__basis">
          <TrendingUp size={15} aria-hidden="true" />
          Based on {Math.round(recommendation.accuracy * 100)}% accuracy
          {typeof recommendation.answered === 'number' ? ` across ${recommendation.answered} answered item${recommendation.answered === 1 ? '' : 's'}` : ' on related items'}.
        </p>
      ) : null}
    </article>
  );
}

function ReviewItem({ item, number }) {
  const status = item.isCorrect === true ? 'correct' : item.isCorrect === false ? 'incorrect' : 'unanswered';
  const Icon = status === 'correct' ? CheckCircle2 : status === 'incorrect' ? XCircle : CircleHelp;
  const selectedOption = item.selectedIndex !== null && item.selectedIndex !== undefined ? item.options[item.selectedIndex] : null;
  const correctOption = item.correctIndex !== null && item.correctIndex !== undefined ? item.options[item.correctIndex] : null;

  return (
    <details className="review-item">
      <summary>
        <span className="review-item__number">Q{number}</span>
        <span className="review-item__question">{item.question}</span>
        <span className="review-item__toggle" aria-hidden="true"><i /></span>
        <span className={`review-item__status review-item__status--${status}`}>
          <Icon size={15} aria-hidden="true" />
          {STATUS_LABELS[status]}
        </span>
        <span className="review-item__badges">
          <LevelBadge level={item.level} />
          <Badge>{CATEGORY_INFO[item.category]?.label ?? item.category}</Badge>
          <Badge tone="info">{TYPE_INFO[item.type]?.label ?? item.type}</Badge>
        </span>
      </summary>
      <div className="review-item__body">
        {item.comparison ? (
          <div className="comparison-panel">
            <div className="comparison-panel__header">
              <GitCompareArrows size={18} aria-hidden="true" />
              <span>Sentence comparison</span>
              <strong>{item.comparison.focus}</strong>
            </div>
            <div className="comparison-sentences">
              <div className="comparison-sentence">
                <span className="comparison-sentence__key">A</span>
                <p><HighlightedText text={item.comparison.sentenceA} highlight={item.comparison.changedA} /></p>
              </div>
              <div className="comparison-sentence">
                <span className="comparison-sentence__key">B</span>
                <p><HighlightedText text={item.comparison.sentenceB} highlight={item.comparison.changedB} /></p>
              </div>
            </div>
          </div>
        ) : null}

        <div className="review-answers">
          <div className="review-answer">
            <span className="review-answer__label">Your answer</span>
            <strong>
              {selectedOption
                ? `${String.fromCharCode(65 + item.selectedIndex)}. ${selectedOption}`
                : 'No answer selected (unanswered)'}
            </strong>
          </div>
          <div className="review-answer review-answer--correct">
            <span className="review-answer__label">Correct answer</span>
            <strong>{correctOption ? `${String.fromCharCode(65 + item.correctIndex)}. ${correctOption}` : 'Unavailable'}</strong>
          </div>
        </div>

        <ul className="review-options">
          {item.options.map((option, index) => {
            const isCorrect = index === item.correctIndex;
            const isSelected = index === item.selectedIndex;
            let stateClass = '';
            let note = null;
            if (isCorrect) {
              stateClass = 'review-option--correct';
              note = <span className="review-option__note"><Check size={15} aria-hidden="true" /> Correct answer</span>;
            } else if (isSelected) {
              stateClass = 'review-option--selected';
              note = <span className="review-option__note"><XCircle size={15} aria-hidden="true" /> Your answer</span>;
            }
            return (
              <li key={index} className={`${stateClass}`.trim()}>
                <span className="review-option__letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span>
                <span className="review-option__text">{option}</span>
                {note}
              </li>
            );
          })}
        </ul>

        <div className="review-explanation">
          <p><Lightbulb size={17} aria-hidden="true" /> Why this is the answer</p>
          <p>{item.explanation}</p>
        </div>

        <footer className="review-item__footer">
          <span>
            <Clock3 size={15} aria-hidden="true" />{' '}
            {item.timeLimitMs
              ? `${Math.round(item.timeLimitMs / 1000)} seconds (${item.stage ?? 'stage'} limit)`
              : `${QUESTION_TIME_RANGE_LABEL} per question`}
          </span>
          <span><Gauge size={15} aria-hidden="true" /> {item.difficulty} difficulty</span>
          {item.timedOut ? <span><XCircle size={15} aria-hidden="true" /> Time expired</span> : null}
        </footer>
      </div>
    </details>
  );
}

export default function Results() {
  const { id } = useParams();
  const result = useMemo(() => findResult(id), [id]);
  const [filter, setFilter] = useState('all');

  const filtered = useMemo(() => {
    if (!result) return [];
    return result.perQuestion.filter((item) => {
      if (filter === 'correct') return item.isCorrect === true;
      if (filter === 'incorrect') return item.isCorrect === false;
      if (filter === 'unanswered') return item.isCorrect === null;
      return true;
    });
  }, [result, filter]);

  if (!result) {
    return (
      <div className="container page-sections">
        <ErrorState
          headingLevel={1}
          title="Result not found"
          description="This result may have been removed, or the link is incomplete. Results are stored locally in your browser."
          action={
            <div className="button-row">
              <Button to="/test">Take a new test</Button>
              <Button variant="secondary" to="/results">View my results</Button>
            </div>
          }
        />
      </div>
    );
  }

  const levelData = result.levelAccuracy ?? [];
  const categoryData = (result.categoryAccuracy ?? []).filter((entry) => entry.total > 0);
  const ielts = result.ielts ?? { available: false, display: 'Not estimated', skills: [], limitations: [] };
  const confidenceDetail = result.cefrConfidenceDetail ?? null;
  const recommendedLevel = result.cefrRecommendedLevel ?? result.cefrNextLevel ?? result.estimatedLevel;
  const completed = result.answered ?? ((result.correct ?? 0) + (result.incorrect ?? 0));
  const totalQuestions = result.totalQuestions ?? result.perQuestion.length;
  const overallAccuracy = typeof result.overallAccuracy === 'number' ? result.overallAccuracy : 0;

  return (
    <div className="page">
      <section className="results-hero">
        <div className="container results-hero__inner">
          <div className="results-hero__content">
            <p className="eyebrow">My Results · Lingua assessment</p>
            <h1>Your English proficiency result</h1>
            <p className="results-hero__meta">
              {formatDateTime(result.submittedAt)} · Version {result.version} · {formatDuration(result.durationSeconds)}
            </p>
            <div className="results-hero__actions">
              <Button to="/test">
                Take another test
                <ArrowRight size={18} aria-hidden="true" />
              </Button>
              <Button to="/results" variant="secondary"><History size={17} aria-hidden="true" /> My Results</Button>
              <Button to="/recommendations" variant="secondary"><Compass size={17} aria-hidden="true" /> Recommendations</Button>
            </div>
          </div>
          <div className="results-hero__score">
            <ScoreRing value={result.percentage ?? 0} label={`Overall accuracy ${Math.round(result.percentage ?? 0)} percent`} size={200} stroke={14}>
              <strong className="results-hero__percent">
                <CountUp value={Math.round(result.percentage ?? 0)} suffix="%" />
              </strong>
              <span>accuracy</span>
            </ScoreRing>
          </div>
        </div>
      </section>

      <div className="container page-sections">
        <div className="result-summary-grid">
          <Card className="result-level-card">
            <CardHeader
              icon={Target}
              title="Estimated CEFR level"
              description="Provisional mastery: at least 5 answered items and 70% accuracy at each level, with lower levels mastered first."
            />
            <div className="result-level-card__main">
              <LevelBadge level={result.estimatedLevel} size="lg" showName />
              <div>
                <h2>{result.levelName}</h2>
                <p>{result.levelDescriptor}</p>
              </div>
            </div>
            <div className="result-level-card__confidence">
              <Badge tone={confidenceTone(result.cefrConfidence)}>{result.cefrConfidence} confidence</Badge>
              {result.cefrBorderline ? <Badge tone="warning">Borderline</Badge> : null}
              <Badge tone={result.cefrMasteryEstablished === false ? 'warning' : 'success'}>
                {result.cefrMasteryEstablished === false ? 'A1 mastery not yet established' : `${result.estimatedLevel} mastery established`}
              </Badge>
            </div>
            <div className="result-next-level">
              <span>Recommended next level</span>
              <strong>{recommendedLevel}</strong>
            </div>
            {result.cefrNotes?.length > 0 ? (
              <ul className="result-notes">
                {result.cefrNotes.map((note) => <li key={note}>{note}</li>)}
              </ul>
            ) : null}
            {levelData.length > 0 ? (
              <details className="result-details">
                <summary>How the level was estimated</summary>
                <div className="table-wrap table-wrap--responsive">
                  <table className="data-table data-table--compact">
                    <caption className="sr-only">CEFR level evidence, accuracy, and mastery</caption>
                    <thead>
                      <tr>
                        <th scope="col">Level</th>
                        <th scope="col">Correct</th>
                        <th scope="col">Answered</th>
                        <th scope="col">Unanswered</th>
                        <th scope="col">Accuracy</th>
                        <th scope="col">Mastery</th>
                      </tr>
                    </thead>
                    <tbody>
                      {levelData.map((entry) => (
                        <tr key={entry.level} className={entry.level === result.estimatedLevel ? 'result-row--estimated' : ''}>
                          <td><span className={`table-level table-level--${entry.level.toLowerCase()}`}>{entry.level}</span></td>
                          <td>{entry.correct}</td>
                          <td>{entry.answered ?? 0}</td>
                          <td>{entry.unanswered ?? 0}</td>
                          <td>{Math.round((entry.accuracy ?? 0) * 100)}%</td>
                          <td>
                            <Badge tone={entry.mastered ? 'success' : entry.sufficientEvidence ? 'warning' : 'soft'}>
                              {entry.mastered ? 'Mastered' : entry.sufficientEvidence ? 'Not reached' : 'Insufficient items'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mobile-cards result-details__cards">
                  {levelData.map((entry) => (
                    <article className="mobile-card" key={entry.level}>
                      <div className="mobile-card__head">
                        <span className={`table-level table-level--${entry.level.toLowerCase()}`}>{entry.level}</span>
                        <Badge tone={entry.mastered ? 'success' : entry.sufficientEvidence ? 'warning' : 'soft'}>
                          {entry.mastered ? 'Mastered' : entry.sufficientEvidence ? 'Not reached' : 'Insufficient items'}
                        </Badge>
                      </div>
                      <dl className="mobile-card__row">
                        <dt>Correct / answered / unanswered</dt>
                        <dd>{entry.correct} / {entry.answered ?? 0} / {entry.unanswered ?? 0}</dd>
                      </dl>
                      <dl className="mobile-card__row">
                        <dt>Accuracy</dt>
                        <dd>{Math.round((entry.accuracy ?? 0) * 100)}%</dd>
                      </dl>
                    </article>
                  ))}
                </div>
              </details>
            ) : null}
          </Card>

          <Card className="result-ielts-card">
            <CardHeader
              icon={Gauge}
              title="Indicative IELTS range"
              description="A qualified range mapped from the CEFR estimate — not an official band score."
            />
            {ielts.available ? (
              <>
                <div className="result-ielts-card__score result-ielts-card__score--range">
                  <strong>{ielts.range.min.toFixed(1)}–{ielts.range.max.toFixed(1)}</strong>
                  <span>indicative range · midpoint rounded to {ielts.band.toFixed(1)}</span>
                </div>
                <ul className="result-ielts-card__adjustments">
                  <li><span>CEFR mapping</span><strong>{result.estimatedLevel}</strong></li>
                  <li><span>Uncertainty around midpoint</span><strong>±{ielts.uncertainty.toFixed(2)}</strong></li>
                  <li><span>Estimate confidence</span><strong>{ielts.confidence?.label ?? 'low'}</strong></li>
                </ul>
              </>
            ) : (
              <InlineNotice tone="warning">
                <strong>No IELTS band is estimated for {result.estimatedLevel}.</strong> Lingua does not fabricate a precise band below B1. Use the CEFR estimate and learning recommendations instead.
              </InlineNotice>
            )}
            <p className="result-ielts-card__disclaimer">{ielts.disclaimer}</p>
          </Card>

          <Card>
            <CardHeader icon={BarChart3} title="Score breakdown" description="Unanswered items are never counted as correct and are excluded from accuracy." />
            <div className="score-breakdown">
              <StatCard label="Correct" value={result.correct} hint={`of ${completed} answered`} tone="success" />
              <StatCard label="Incorrect" value={result.incorrect} hint="Answered incorrectly" tone="warning" />
              <StatCard label="Unanswered" value={result.unanswered} hint="Excluded from accuracy" tone="neutral" />
            </div>
            <div className="result-score-lines">
              <div><span>Overall accuracy (correct ÷ answered)</span><strong>{Math.round(overallAccuracy * 100)}%</strong></div>
              <div><span>Completion (answered ÷ total)</span><strong>{Math.round((completed / totalQuestions) * 100)}%</strong></div>
              <div><span>Exam time</span><strong>{formatDuration(result.durationSeconds)}</strong></div>
            </div>
          </Card>
        </div>

        <section aria-labelledby="confidence-heading">
          <SectionHeading
            eyebrow="Confidence & evidence"
            title="How much should you trust this estimate?"
            description="Confidence reflects answered count, coverage across CEFR levels, consistency of the mastery pattern, and available skill evidence."
            id="confidence-heading"
          />
          <div className="confidence-grid">
            <Card>
              <CardHeader icon={ListChecks} title="CEFR evidence coverage" description={`${completed} of ${totalQuestions} questions answered.`} />
              <ProgressBar
                value={confidenceDetail?.score ?? 0}
                max={100}
                label="Evidence score"
                srLabel="Evidence coverage score"
              />
              <dl className="evidence-facts">
                <div><dt>Answered</dt><dd>{completed} / {totalQuestions}</dd></div>
                <div><dt>Levels with ≥5 answered</dt><dd>{confidenceDetail?.factors?.levelsWithEvidence ?? '—'} / 6</dd></div>
                <div><dt>Difficulty coverage</dt><dd>{confidenceDetail?.factors?.difficultyCoverage != null ? `${Math.round(confidenceDetail.factors.difficultyCoverage * 100)}%` : '—'}</dd></div>
                <div><dt>Pattern consistency</dt><dd>{confidenceDetail?.factors?.consistency != null ? `${Math.round(confidenceDetail.factors.consistency * 100)}%` : '—'}</dd></div>
              </dl>
              {result.psychometric?.available ? (
                <p className="result-psychometric">
                  Provisional Rasch-style ability: <strong>{result.psychometric.abilityLogits.toFixed(2)} logits</strong>
                  {' '}(SE ≈ {result.psychometric.standardError?.toFixed(2) ?? '—'}). Uncalibrated supplementary evidence only.
                </p>
              ) : null}
            </Card>

            <Card>
              <CardHeader icon={Gauge} title="IELTS confidence & limitations" description="No direct IELTS skill tasks are included in Lingua." />
              <div className="confidence-pill-row">
                <Badge tone={confidenceTone(ielts.confidence?.label)}>{ielts.confidence?.label ?? 'insufficient'} confidence</Badge>
                <Badge tone="soft">Score {ielts.confidence?.score ?? 0}/100</Badge>
              </div>
              <ul className="limitation-list">
                {(ielts.limitations ?? []).map((limitation) => <li key={limitation}>{limitation}</li>)}
              </ul>
              <details className="result-details">
                <summary>Confidence factor breakdown</summary>
                <dl className="evidence-facts">
                  <div><dt>Answer coverage</dt><dd>{Math.round((ielts.confidence?.factors?.answerCoverage ?? 0) * 100)}%</dd></div>
                  <div><dt>Difficulty coverage</dt><dd>{Math.round((ielts.confidence?.factors?.difficultyCoverage ?? 0) * 100)}%</dd></div>
                  <div><dt>Consistency</dt><dd>{Math.round((ielts.confidence?.factors?.consistency ?? 0) * 100)}%</dd></div>
                  <div><dt>Direct skill evidence</dt><dd>{Math.round((ielts.confidence?.factors?.skillEvidence ?? 0) * 100)}%</dd></div>
                </dl>
              </details>
            </Card>

            <Card>
              <CardHeader icon={CircleHelp} title="IELTS skills" description="Every IELTS skill is outside the scope of this assessment." />
              <div className="table-wrap table-wrap--responsive">
                <table className="data-table data-table--compact">
                  <caption className="sr-only">IELTS skills assessment status</caption>
                  <thead>
                    <tr><th scope="col">Skill</th><th scope="col">Status</th><th scope="col">Why</th></tr>
                  </thead>
                  <tbody>
                    {(ielts.skills ?? []).map((item) => (
                      <tr key={item.skill}>
                        <th scope="row">{item.skill}</th>
                        <td><Badge tone="soft">{item.status}</Badge></td>
                        <td>{item.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mobile-cards">
                {(ielts.skills ?? []).map((item) => (
                  <article className="mobile-card" key={item.skill}>
                    <div className="mobile-card__head">
                      <strong>{item.skill}</strong>
                      <Badge tone="soft">{item.status}</Badge>
                    </div>
                    <dl className="mobile-card__row">
                      <dt>Why</dt>
                      <dd>{item.note}</dd>
                    </dl>
                  </article>
                ))}
              </div>
            </Card>
          </div>
        </section>

        <section aria-labelledby="analytics-heading">
          <SectionHeading
            eyebrow="Analytics"
            title="Performance by level and category"
            description="Accuracy is correct ÷ answered within each group. Unanswered items are tracked separately."
            id="analytics-heading"
          />
          <div className="breakdown-grid">
            <Card>
              <CardHeader title="Performance by CEFR level" description="Mastery requires at least 5 answered items and 70% accuracy at each level." />
              <ul className="accuracy-list">
                {levelData.map((entry) => {
                  const accuracy = entry.accuracy ?? 0;
                  return (
                    <li className="accuracy-row" key={entry.level}>
                      <div className="accuracy-row__head">
                        <LevelBadge level={entry.level} showName />
                        <span className="accuracy-row__value">{Math.round(accuracy * 100)}%</span>
                      </div>
                      <div className="accuracy-row__track" aria-hidden="true">
                        <span
                          className="accuracy-row__fill"
                          style={{
                            width: `${Math.max(0, Math.min(100, accuracy * 100))}%`,
                            '--bar-color': `var(--level-${entry.level.toLowerCase()})`,
                          }}
                        />
                      </div>
                      <span className="accuracy-row__detail">
                        {entry.correct} correct · {entry.answered ?? 0} answered · {entry.unanswered ?? 0} unanswered
                        {entry.mastered ? ' · Mastered' : entry.sufficientEvidence ? ' · Below 70%' : ' · Needs 5+ answered'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card>
              <CardHeader title="Performance by category" description="Grammar, vocabulary, sentence structure, and comprehension items included in this exam." />
              <ul className="accuracy-list">
                {categoryData.map((entry) => (
                  <li className="accuracy-row" key={entry.category}>
                    <div className="accuracy-row__head">
                      <span className="accuracy-row__label">{entry.label}</span>
                      <span className="accuracy-row__value">{Math.round((entry.accuracy ?? 0) * 100)}%</span>
                    </div>
                    <div className="accuracy-row__track" aria-hidden="true">
                      <span className="accuracy-row__fill" style={{ width: `${Math.max(0, Math.min(100, (entry.accuracy ?? 0) * 100))}%` }} />
                    </div>
                    <span className="accuracy-row__detail">
                      {entry.correct} of {entry.answered ?? 0} answered correct · {entry.unanswered ?? 0} unanswered
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </section>

        <section aria-labelledby="feedback-heading">
          <SectionHeading
            eyebrow="Detailed feedback"
            title="Strongest and weakest areas"
            description="Based only on groups where you answered at least one question."
            id="feedback-heading"
          />
          <div className="feedback-grid">
            <Card>
              <CardHeader icon={TrendingUp} title="Strongest areas" description="Highest accuracy among levels and categories you answered." />
              {result.strongestAreas?.length ? (
                <ul className="area-list">
                  {result.strongestAreas.map((area) => (
                    <li className="area-row" key={`${area.scope}-${area.level ?? area.category}`}>
                      <div className="area-row__head">
                        <span className="area-row__scope">{area.scope === 'level' ? 'Level' : 'Category'}</span>
                        <strong>{area.label}</strong>
                      </div>
                      <span className="area-row__value">{Math.round(area.accuracy * 100)}%</span>
                      <div className="area-row__meter" aria-hidden="true">
                        <span style={{ width: `${Math.max(0, Math.min(100, area.accuracy * 100))}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState compact title="No answered evidence" description="Answer at least one question to see your strongest area." />}
            </Card>
            <Card>
              <CardHeader icon={Target} title="Weakest areas" description="Lowest accuracy among levels and categories you answered." />
              {result.weakestAreas?.length ? (
                <ul className="area-list">
                  {result.weakestAreas.map((area) => (
                    <li className="area-row" key={`${area.scope}-${area.level ?? area.category}`}>
                      <div className="area-row__head">
                        <span className="area-row__scope">{area.scope === 'level' ? 'Level' : 'Category'}</span>
                        <strong>{area.label}</strong>
                      </div>
                      <span className="area-row__value">{Math.round(area.accuracy * 100)}%</span>
                      <div className="area-row__meter" aria-hidden="true">
                        <span style={{ width: `${Math.max(0, Math.min(100, area.accuracy * 100))}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState compact title="No answered evidence" description="Answer at least one question to see where to focus next." />}
            </Card>
            <Card>
              <CardHeader icon={ListChecks} title="Next level & focus" description="Recommended from your mastery pattern and category evidence." />
              <div className="next-level-panel">
                <span className="eyebrow">Recommended next level</span>
                <div><LevelBadge level={recommendedLevel} size="lg" showName /></div>
                <p>
                  {result.cefrMasteryEstablished === false
                    ? 'Consolidate A1 foundations before moving up. Focus on the lowest-accuracy groups below.'
                    : recommendedLevel === result.estimatedLevel
                      ? 'You have reached the top of the CEFR scale assessed here; keep extending precision and range.'
                      : `Build evidence at ${recommendedLevel} while keeping lower-level accuracy secure.`}
                </p>
              </div>
              {result.recommendedImprovementAreas?.length ? (
                <div className="improvement-areas">
                  <h3>Recommended improvement areas</h3>
                  <div>
                    {result.recommendedImprovementAreas.map((area) => <span key={area}>{area}</span>)}
                  </div>
                </div>
              ) : null}
              <Button to="/recommendations" variant="secondary" size="sm">
                Full recommendations
                <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </Card>
          </div>
        </section>

        <section aria-labelledby="recommendations-heading">
          <SectionHeading
            eyebrow="Recommendations"
            title="Personalised next steps"
            description="Data-driven guidance derived from your CEFR evidence, category accuracy, and unanswered items."
            id="recommendations-heading"
            actions={<Button to="/recommendations" variant="secondary" size="sm">Open recommendations page</Button>}
          />
          <div className="recommendation-grid">
            {(result.recommendations ?? []).map((recommendation) => (
              <RecommendationCard key={recommendation.id} recommendation={recommendation} />
            ))}
          </div>
        </section>

        <section aria-labelledby="review-heading">
          <div className="review-header">
            <div>
              <p className="eyebrow">Question review</p>
              <h2 id="review-heading">Review every answer</h2>
              <p>Compare your selection with the correct answer and read the explanation. Unanswered questions are marked clearly.</p>
            </div>
            <div className="review-controls">
              <label className="select-label" htmlFor="review-filter">
                <Filter size={16} aria-hidden="true" />
                Filter
              </label>
              <select id="review-filter" value={filter} onChange={(event) => setFilter(event.target.value)}>
                <option value="all">All {result.perQuestion.length}</option>
                <option value="correct">Correct</option>
                <option value="incorrect">Incorrect</option>
                <option value="unanswered">Unanswered</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Filter}
              title="No questions in this filter"
              description="Try a different filter to review more of your examination."
            />
          ) : (
            <div className="review-list">
              {filtered.map((item) => (
                <ReviewItem key={item.questionId} item={item} number={item.index + 1} />
              ))}
            </div>
          )}
        </section>

        <div className="results-disclaimer">
          <CircleHelp size={22} aria-hidden="true" />
          <div>
            <h2>Interpret your result with care</h2>
            <p>
              Lingua provides a provisional CEFR estimate and an indicative IELTS range mapped from it.
              It is not an official certification or an IELTS score. A 50-question multiple-choice
              assessment cannot measure speaking, writing, listening, or exam-day performance. Use the
              result as a learning indicator and consider a recognised test if you need an official score.
            </p>
          </div>
        </div>

        <div className="results-actions">
          <Button to="/test"><RotateCcw size={18} aria-hidden="true" /> Take another test</Button>
          <Button variant="secondary" to="/results"><History size={18} aria-hidden="true" /> My Results</Button>
          <Button variant="ghost" onClick={() => window.print()}>Print this result</Button>
        </div>

        <div className="results-meta">
          <span><Database size={15} aria-hidden="true" /> Stored locally in your browser</span>
          <span>Version {result.version} · {formatDate(result.submittedAt)}</span>
          <span>Level estimate: {result.estimatedLevel} ({result.levelName})</span>
        </div>
      </div>
    </div>
  );
}
