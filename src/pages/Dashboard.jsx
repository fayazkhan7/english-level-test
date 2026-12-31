import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardCheck,
  Compass,
  Gauge,
  History,
  Layers3,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { LevelBadge, Badge } from '../components/ui/Badge.jsx';
import { PageIntro } from '../components/ui/PageIntro.jsx';
import { ScoreRing } from '../components/ui/ScoreRing.jsx';
import { StatCard } from '../components/ui/StatCard.jsx';
import { InlineNotice } from '../components/ui/States.jsx';
import { ProgressBar } from '../components/ui/ProgressBar.jsx';
import { TOTAL_QUESTIONS, VERSION_COUNT } from '../engine/constants.js';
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
    to: '/recommendations',
    index: '02',
    title: 'Learning Recommendations',
    description: 'What to study next, drawn from your weakest levels and skill areas.',
  },
  {
    to: '/cefr',
    index: '03',
    title: 'CEFR Guide',
    description: 'What each of the six levels means and how placement is decided.',
  },
  {
    to: '/ielts',
    index: '04',
    title: 'IELTS Guide',
    description: 'Indicative band ranges and the limits of a grammar and vocabulary test.',
  },
  {
    to: '/settings',
    index: '05',
    title: 'Settings',
    description: 'Light, Sepia, or Dark appearance, motion, timer length, and local data.',
  },
  {
    to: '/about',
    index: '06',
    title: 'About Lingua',
    description: 'Who made it, why it exists, and what it does not claim to be.',
  },
];

function ieltsSummary(result) {
  if (!result?.ielts) return 'Not estimated';
  if (result.ielts.available && result.ielts.range) {
    return `${result.ielts.range.min.toFixed(1)}–${result.ielts.range.max.toFixed(1)}`;
  }
  return result.ielts.display ?? 'Not estimated';
}

export default function Dashboard() {
  const history = useMemo(() => loadHistory(), []);
  const lastResult = useMemo(() => loadLastResult(), []);
  const draft = useMemo(() => loadDraft(), []);
  const latest = lastResult ?? history[0] ?? null;
  const answeredDraft = draft ? draft.questions.filter((question) => question.answered).length : 0;

  return (
    <div className="page">
      <PageIntro
        eyebrow="Dashboard"
        title="Your English, clearly measured"
        description="Track your latest CEFR estimate, review evidence by level, and move into focused practice."
        actions={
          <div className="button-row">
            <Button to="/test" size="lg">
              Start English Test
              <ArrowRight size={18} aria-hidden="true" />
            </Button>
            {draft ? (
              <Button to="/exam" variant="secondary" size="lg">
                Resume test ({answeredDraft}/50)
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="container page-sections">
        {draft ? (
          <InlineNotice tone="info">
            You have an unfinished {TOTAL_QUESTIONS}-question test with {answeredDraft} answer{answeredDraft === 1 ? '' : 's'} saved.{' '}
            <Button to="/exam" size="sm" variant="secondary">Continue where you left off</Button>
          </InlineNotice>
        ) : null}

        {latest ? (
          <section className="dashboard-overview" aria-labelledby="latest-heading">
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
                    <strong>{Math.round(latest.percentage ?? 0)}%</strong>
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
          </section>
        ) : (
          <Card className="dashboard-empty">
            <CardHeader
              icon={ClipboardCheck}
              title="Take your first assessment"
              description={`Answer ${TOTAL_QUESTIONS} single-sentence questions across A1–C2. Choose from ${VERSION_COUNT} versions with a per-question timer.`}
            />
            <div className="button-row">
              <Button to="/test">
                Start English Test
                <ArrowRight size={17} aria-hidden="true" />
              </Button>
              <Button to="/cefr" variant="secondary">Read the CEFR Guide</Button>
            </div>
          </Card>
        )}

        <section aria-labelledby="dashboard-progress-heading">
          <div className="section-heading">
            <div className="section-heading__main">
              <p className="eyebrow">Evidence</p>
              <h2 id="dashboard-progress-heading">Performance by CEFR level</h2>
              <p className="section-heading__description">
                The latest result requires at least five answered items and 70% accuracy at each level, with all lower levels mastered first.
              </p>
            </div>
          </div>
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
                      <ProgressBar value={accuracy * 100} srLabel={`${entry.level} accuracy`} />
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
        </section>

        <section aria-labelledby="dashboard-actions-heading">
          <div className="section-heading">
            <div className="section-heading__main">
              <p className="eyebrow">Index</p>
              <h2 id="dashboard-actions-heading">More from Lingua</h2>
            </div>
          </div>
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
        </section>
      </div>
    </div>
  );
}
