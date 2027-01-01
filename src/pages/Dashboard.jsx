import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardCheck,
  Compass,
  Gauge,
  History,
  Layers3,
  ListChecks,
  PenLine,
  Sparkles,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { LevelBadge, Badge } from '../components/ui/Badge.jsx';
import { ScoreRing } from '../components/ui/ScoreRing.jsx';
import { StatCard } from '../components/ui/StatCard.jsx';
import { ProgressBar } from '../components/ui/ProgressBar.jsx';
import { InlineNotice } from '../components/ui/States.jsx';
import { SectionHeading } from '../components/ui/SectionHeading.jsx';
import { LevelScale } from '../components/ui/LevelScale.jsx';
import { LevelCard } from '../components/ui/LevelCard.jsx';
import { CountUp } from '../components/ui/CountUp.jsx';
import { Reveal } from '../components/ui/Reveal.jsx';
import { HeroBackdrop } from '../components/ui/HeroBackdrop.jsx';
import { SampleQuestion } from '../components/ui/SampleQuestion.jsx';
import {
  ESTIMATED_EXAM_MINUTES,
  LEVELS,
  LEVEL_INFO,
  QUESTION_COUNTS,
  TOTAL_QUESTIONS,
  VERSION_COUNT,
} from '../engine/constants.js';
import { loadDraft, loadHistory, loadLastResult } from '../services/storageService.js';
import { formatDate, formatDuration } from '../utils/format.js';

const DIRECTORY = [
  {
    to: '/results',
    index: '01',
    title: 'My Results',
    description: 'Every saved attempt, side-by-side comparison, and deletion controls.',
  },
  {
    to: '/materials',
    index: '02',
    title: 'Learning Materials',
    description: 'PDF guides and YouTube videos grouped by CEFR level, with search and filters.',
  },
  {
    to: '/recommendations',
    index: '03',
    title: 'Learning Recommendations',
    description: 'What to study next, drawn from your weakest levels and skill areas.',
  },
  {
    to: '/cefr',
    index: '04',
    title: 'CEFR Guide',
    description: 'What each of the six levels means and how placement is decided.',
  },
  {
    to: '/ielts',
    index: '05',
    title: 'IELTS Guide',
    description: 'Indicative band ranges and the limits of a grammar and vocabulary test.',
  },
  {
    to: '/settings',
    index: '06',
    title: 'Settings',
    description: 'White, Black, or Blue appearance, motion, timer length, and local data.',
  },
  {
    to: '/about',
    index: '07',
    title: 'About Lingua',
    description: 'Who made it, why it exists, and what it does not claim to be.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: ClipboardCheck,
    title: 'Answer 50 questions',
    text: `One question at a time across six CEFR levels, ordered from basic to hard, with ${QUESTION_COUNTS.A1 + QUESTION_COUNTS.A2} easy, ${QUESTION_COUNTS.B1 + QUESTION_COUNTS.B2} intermediate, and ${QUESTION_COUNTS.C1 + QUESTION_COUNTS.C2} advanced items.`,
  },
  {
    step: '02',
    icon: Gauge,
    title: 'Get a level-aware estimate',
    text: 'Placement follows a mastery staircase: at least 5 answered items and 70% accuracy per level, with every lower level mastered first.',
  },
  {
    step: '03',
    icon: Sparkles,
    title: 'Turn evidence into a plan',
    text: 'Review every answer, compare attempts over time, and see the weakest levels and skill areas to practise next.',
  },
];

function ieltsSummary(result) {
  if (!result?.ielts) return 'Not estimated';
  if (result.ielts.available && result.ielts.range) {
    return `${result.ielts.range.min.toFixed(1)}–${result.ielts.range.max.toFixed(1)}`;
  }
  return result.ielts.display ?? 'Not estimated';
}

function LevelExplorer() {
  const [activeLevel, setActiveLevel] = useState('B1');
  const tabRefs = useRef({});

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % LEVELS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + LEVELS.length) % LEVELS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = LEVELS.length - 1;
    if (nextIndex === undefined) return;
    event.preventDefault();
    const nextLevel = LEVELS[nextIndex];
    setActiveLevel(nextLevel);
    tabRefs.current[nextLevel]?.focus();
  };

  const detail = LEVEL_INFO[activeLevel];

  return (
    <div className="level-explorer">
      <div className="level-explorer__tabs" role="tablist" aria-label="Explore CEFR levels">
        {LEVELS.map((level, index) => {
          const selected = activeLevel === level;
          return (
            <button
              key={level}
              ref={(node) => {
                tabRefs.current[level] = node;
              }}
              type="button"
              role="tab"
              id={`home-level-tab-${level}`}
              aria-selected={selected}
              aria-controls={`home-level-panel-${level}`}
              tabIndex={selected ? 0 : -1}
              className={`level-explorer__tab level-explorer__tab--${level.toLowerCase()}`}
              onClick={() => setActiveLevel(level)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              <strong>{level}</strong>
              <span>{LEVEL_INFO[level].name}</span>
            </button>
          );
        })}
      </div>

      <div
        className="level-explorer__panel"
        id={`home-level-panel-${activeLevel}`}
        role="tabpanel"
        aria-labelledby={`home-level-tab-${activeLevel}`}
        tabIndex={0}
        style={{ '--level-color': `var(--level-${activeLevel.toLowerCase()})` }}
      >
        <LevelCard key={activeLevel} level={activeLevel} showLink={false} />
        <div className="level-explorer__side">
          <div>
            <p className="eyebrow">{activeLevel} · {detail.name}</p>
            <h3>What the test measures here</h3>
          </div>
          <p>{detail.descriptor}</p>
          <div className="level-explorer__meta">
            <Badge tone="soft">{QUESTION_COUNTS[activeLevel]} questions in every test</Badge>
            <Badge tone="soft">70% mastery target</Badge>
          </div>
          <Button to="/cefr" variant="secondary" size="sm">
            Open the CEFR Guide
            <ArrowRight size={16} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const history = useMemo(() => loadHistory(), []);
  const lastResult = useMemo(() => loadLastResult(), []);
  const draft = useMemo(() => loadDraft(), []);
  const latest = lastResult ?? history[0] ?? null;
  const answeredDraft = draft ? draft.questions.filter((question) => question.answered).length : 0;

  return (
    <div className="page home-page">
      <section className="home-hero" aria-labelledby="home-title">
        <HeroBackdrop />
        <div className="container home-hero__inner">
          <div className="home-hero__content">
            <p className="eyebrow">CEFR English assessment</p>
            <h1 id="home-title" className="home-hero__title">
              Your English,{' '}
              <span className="hero-accent">clearly measured</span>
            </h1>
            <p className="home-hero__lead">
              A {TOTAL_QUESTIONS}-question adaptive-style self-assessment across A1 to C2. Get a transparent
              CEFR estimate, an indicative IELTS range, and a study plan drawn from your own answers.
            </p>
            <div className="home-hero__actions">
              {draft ? (
                <Button to="/exam" size="lg">
                  Resume test ({answeredDraft}/{TOTAL_QUESTIONS})
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>
              ) : (
                <Button to="/test" size="lg">
                  Start English Test
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>
              )}
              <Button to="/cefr" variant="secondary" size="lg">
                Explore CEFR levels
              </Button>
            </div>
            <ul className="home-hero__facts">
              <li><ListChecks size={16} aria-hidden="true" /> {TOTAL_QUESTIONS} questions</li>
              <li><Layers3 size={16} aria-hidden="true" /> 6 CEFR levels</li>
              <li><Gauge size={16} aria-hidden="true" /> About {ESTIMATED_EXAM_MINUTES} minutes</li>
              <li><ClipboardCheck size={16} aria-hidden="true" /> No account needed</li>
            </ul>
          </div>

          <aside className="hero-panel" aria-label="Fixed question distribution">
            <div className="hero-panel__head">
              <span className="hero-panel__title">Fixed distribution</span>
              <Badge tone="soft">{TOTAL_QUESTIONS} items</Badge>
            </div>
            <LevelScale large showCounts label="Questions per CEFR level" />
            <p className="hero-panel__caption">
              Every test draws the same number of items from each level, then scores mastery level by level
              with the lower levels as prerequisites.
            </p>
          </aside>
        </div>
      </section>

      <div className="container page-sections">
        {draft ? (
          <Reveal>
            <InlineNotice tone="info">
              You have an unfinished {TOTAL_QUESTIONS}-question test with {answeredDraft} answer{answeredDraft === 1 ? '' : 's'} saved.
              The timer keeps running while you are away, so resume from the button above when you are ready.
            </InlineNotice>
          </Reveal>
        ) : null}

        <Reveal as="section" className="home-section" aria-labelledby="dashboard-overview-heading">
          <h2 id="dashboard-overview-heading" className="sr-only">Your latest activity</h2>
          {latest ? (
            <div className="dashboard-overview">
              <Card className="dashboard-latest">
                <CardHeader
                  icon={Gauge}
                  title="Latest result"
                  description={`${formatDate(latest.submittedAt)} · Version ${latest.version ?? 1} · ${formatDuration(latest.durationSeconds)}`}
                  actions={<Button size="sm" variant="secondary" to={`/results/${latest.id}`}>Open result</Button>}
                />
                <div className="dashboard-latest__body">
                  <div className="dashboard-latest__ring">
                    <ScoreRing
                      value={latest.percentage ?? 0}
                      size={148}
                      stroke={12}
                      label={`Latest accuracy ${Math.round(latest.percentage ?? 0)} percent`}
                    >
                      <strong><CountUp value={Number(latest.percentage ?? 0)} decimals={1} suffix="%" /></strong>
                      <span>accuracy</span>
                    </ScoreRing>
                  </div>
                  <div className="dashboard-latest__details">
                    <div className="dashboard-latest__level">
                      <LevelBadge level={latest.estimatedLevel ?? 'A1'} size="lg" showName />
                      {latest.cefrRecommendedLevel ? (
                        <Badge tone="info">Recommended next: {latest.cefrRecommendedLevel}</Badge>
                      ) : null}
                    </div>
                    <p className="dashboard-latest__ielts">
                      <strong>Indicative IELTS range:</strong> {ieltsSummary(latest)}
                    </p>
                    <p className="dashboard-latest__meta">
                      {latest.correct ?? 0} correct · {latest.incorrect ?? 0} incorrect · {latest.unanswered ?? 0} unanswered
                      {typeof latest.overallAccuracy === 'number' ? ` · ${Math.round(latest.overallAccuracy * 100)}% accuracy on answered items` : ''}
                    </p>
                    <div className="button-row">
                      <Button to="/recommendations" variant="secondary" size="sm">
                        <Compass size={16} aria-hidden="true" />
                        View recommendations
                      </Button>
                      <Button to="/results" variant="ghost" size="sm">
                        <History size={16} aria-hidden="true" />
                        All results
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>

              <div className="dashboard-stats">
                <StatCard
                  label="Tests completed"
                  value={history.length}
                  hint="Saved locally on this device"
                  icon={ClipboardCheck}
                />
                <StatCard
                  label="Latest CEFR estimate"
                  value={latest.estimatedLevel ?? '—'}
                  hint={`${latest.cefrConfidence ?? 'moderate'} confidence`}
                  icon={Layers3}
                  tone="success"
                />
                <StatCard
                  label="Latest IELTS range"
                  value={ieltsSummary(latest)}
                  hint={latest.ielts?.available ? 'Indicative only' : 'Not estimated below B1'}
                  icon={Gauge}
                />
              </div>
            </div>
          ) : (
            <Card className="dashboard-empty">
              <CardHeader
                icon={ClipboardCheck}
                title="Take your first assessment"
                description={`Answer ${TOTAL_QUESTIONS} single-sentence questions across A1–C2. Choose from ${VERSION_COUNT} versions with a per-question timer.`}
              />
              <p className="dashboard-placeholder">
                Your saved attempts, level history, and recommendations will appear here once you finish a test.
                Start from the button at the top of the page, or read the CEFR Guide first if you want to know what each level means.
              </p>
              <div className="button-row">
                <Button to="/cefr" variant="secondary">Read the CEFR Guide</Button>
                <Button to="/about#scoring" variant="ghost">How scoring works</Button>
              </div>
            </Card>
          )}
        </Reveal>

        <Reveal as="section" className="home-section" aria-labelledby="home-sample-heading">
          <SectionHeading
            eyebrow="Try it out"
            title="See how a question feels"
            description="This is a labelled sample question kept separate from the live question bank. Select an answer, save it, then reveal the explanation."
            id="home-sample-heading"
          />
          <SampleQuestion />
        </Reveal>

        <Reveal as="section" className="home-section" aria-labelledby="home-levels-heading">
          <SectionHeading
            eyebrow="CEFR ladder"
            title="Explore the six levels"
            description="Move across the spectrum from A1 to C2 with click, tap, or the arrow keys. Every level appears in every test."
            id="home-levels-heading"
          />
          <LevelExplorer />
        </Reveal>

        <Reveal as="section" className="home-section" aria-labelledby="home-how-heading">
          <SectionHeading
            eyebrow="How it works"
            title="Three steps from question to plan"
            description="No sign-up, no server, and no hidden scoring rules."
            id="home-how-heading"
          />
          <ol className="step-grid">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <li className="step-card" key={item.step}>
                  <div className="step-card__top">
                    <span className="step-card__index" aria-hidden="true">{item.step}</span>
                    <span className="step-card__icon" aria-hidden="true"><Icon size={20} /></span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </li>
              );
            })}
          </ol>
        </Reveal>

        <Reveal as="section" className="home-section" aria-labelledby="dashboard-progress-heading">
          <SectionHeading
            eyebrow="Evidence"
            title="Performance by CEFR level"
            description="The latest result requires at least five answered items and 70% accuracy at each level, with all lower levels mastered first."
            id="dashboard-progress-heading"
          />
          {latest?.levelAccuracy ? (
            <Card>
              <ul className="accuracy-list">
                {latest.levelAccuracy.map((entry) => {
                  const accuracy = entry.answered > 0 ? entry.accuracy : 0;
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
                        {entry.correct} of {entry.answered ?? 0} answered correct · {entry.unanswered ?? 0} unanswered of {entry.total}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : (
            <Card>
              <p className="dashboard-placeholder">Your per-level evidence will appear here after your first completed test.</p>
            </Card>
          )}
        </Reveal>

        <Reveal as="section" className="home-section" aria-labelledby="dashboard-actions-heading">
          <SectionHeading
            eyebrow="Index"
            title="More from Lingua"
            description="Guides, saved results, and preferences — all stored on this device."
            id="dashboard-actions-heading"
          />
          <ul className="directory-list">
            {DIRECTORY.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="directory-row">
                  <span className="directory-row__index" aria-hidden="true">{item.index}</span>
                  <span className="directory-row__body">
                    <span className="directory-row__title">{item.title}</span>
                    <span className="directory-row__description">{item.description}</span>
                  </span>
                  <ArrowRight size={18} aria-hidden="true" className="directory-row__arrow" />
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </div>
  );
}
