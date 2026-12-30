import { useMemo } from 'react';
import { ArrowRight, Compass, Lightbulb, Target, TrendingUp } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { Badge, LevelBadge } from '../components/ui/Badge.jsx';
import { PageIntro } from '../components/ui/PageIntro.jsx';
import { EmptyState, InlineNotice } from '../components/ui/States.jsx';
import { ProgressBar } from '../components/ui/ProgressBar.jsx';
import { CATEGORY_INFO } from '../engine/constants.js';
import { loadHistory, loadLastResult } from '../services/storageService.js';
import { formatDate } from '../utils/format.js';

export default function Recommendations() {
  const result = useMemo(() => loadLastResult() ?? loadHistory()[0] ?? null, []);

  if (!result) {
    return (
      <div className="page">
        <PageIntro
          eyebrow="Learning Recommendations"
          title="Your next steps will appear here"
          description="Recommendations are generated from your latest result: CEFR mastery evidence, category accuracy, and unanswered items."
        />
        <div className="container page-sections">
          <EmptyState
            icon={Compass}
            title="No result to build recommendations from"
            description="Complete a 50-question English test first. Lingua will then identify your recommended next level and the highest-priority focus areas."
            action={<Button to="/test">Start English Test <ArrowRight size={17} aria-hidden="true" /></Button>}
          />
        </div>
      </div>
    );
  }

  const targetLevel = result.cefrRecommendedLevel ?? result.cefrNextLevel ?? result.estimatedLevel;
  const weakCategories = (result.categoryAccuracy ?? [])
    .filter((entry) => Number(entry.answered ?? 0) > 0 && entry.accuracy < 0.7)
    .sort((a, b) => a.accuracy - b.accuracy);
  const strongCategories = (result.categoryAccuracy ?? [])
    .filter((entry) => Number(entry.answered ?? 0) > 0)
    .sort((a, b) => b.accuracy - a.accuracy)
    .slice(0, 2);

  return (
    <div className="page">
      <PageIntro
        eyebrow="Learning Recommendations"
        title="What to focus on next"
        description={`Generated from your attempt on ${formatDate(result.submittedAt)}. Priorities come from your mastery pattern and answered-item accuracy, not a fixed script.`}
        aside={
          <div className="recommendation-target">
            <span className="eyebrow">Recommended next level</span>
            <LevelBadge level={targetLevel} size="lg" showName />
            <p>
              {result.cefrMasteryEstablished === false
                ? 'A1 mastery is not established yet. Consolidate foundations before advancing.'
                : targetLevel === result.estimatedLevel
                  ? 'You are at the top of the assessed scale. Maintain and extend your precision.'
                  : `Build secure evidence at ${targetLevel} while keeping lower levels strong.`}
            </p>
          </div>
        }
      />

      <div className="container page-sections">
        <div className="recommendation-summary-grid">
          <Card>
            <CardHeader icon={Target} title="Current estimate" description="Your most recent CEFR placement." />
            <div className="recommendation-current">
              <LevelBadge level={result.estimatedLevel} size="lg" showName />
              <Badge tone={result.cefrConfidence === 'high' ? 'success' : 'soft'}>{result.cefrConfidence} confidence</Badge>
              {result.cefrBorderline ? <Badge tone="warning">Borderline</Badge> : null}
            </div>
            <p className="recommendation-muted">
              {result.cefrMasteryEstablished === false
                ? 'The A1 floor is provisional because mastery was not established.'
                : `Mastered through ${result.cefrMasteredThrough ?? result.estimatedLevel}; next target is ${targetLevel}.`}
            </p>
          </Card>

          <Card>
            <CardHeader icon={TrendingUp} title="Evidence driving these recommendations" description="Based on groups with at least one answered item." />
            <dl className="evidence-facts">
              <div><dt>Accuracy (correct ÷ answered)</dt><dd>{Math.round((result.overallAccuracy ?? 0) * 100)}%</dd></div>
              <div><dt>Answered</dt><dd>{result.answered ?? 0} / {result.totalQuestions ?? 50}</dd></div>
              <div><dt>Strongest categories</dt><dd>{strongCategories.map((entry) => `${entry.label} ${Math.round(entry.accuracy * 100)}%`).join(', ') || '—'}</dd></div>
              <div><dt>Categories below 70%</dt><dd>{weakCategories.map((entry) => `${entry.label} ${Math.round(entry.accuracy * 100)}%`).join(', ') || 'None'}</dd></div>
            </dl>
            <div className="button-row recommendation-result-link">
              <Button to={`/results/${result.id}`} variant="secondary" size="sm">Open full result</Button>
            </div>
          </Card>
        </div>

        <section aria-labelledby="recommendation-list-heading">
          <div className="section-heading">
            <div className="section-heading__main">
              <p className="eyebrow">Prioritised actions</p>
              <h2 id="recommendation-list-heading">Recommended learning plan</h2>
              <p className="section-heading__description">
                High-priority items come first. Each recommendation cites the evidence behind it.
              </p>
            </div>
          </div>
          <div className="recommendation-grid">
            {(result.recommendations ?? []).map((recommendation) => {
              const isLevel = recommendation.scope === 'level';
              const isCategory = recommendation.scope === 'category';
              const Icon = isLevel ? Target : isCategory ? Lightbulb : TrendingUp;
              return (
                <article className={`recommendation-card recommendation-card--${recommendation.priority}`} key={recommendation.id}>
                  <header className="recommendation-card__header">
                    <span className="recommendation-card__icon"><Icon size={21} aria-hidden="true" /></span>
                    <div>
                      <div className="recommendation-card__meta">
                        {isLevel && recommendation.level ? <LevelBadge level={recommendation.level} /> : null}
                        {recommendation.category ? <Badge>{CATEGORY_INFO[recommendation.category]?.label ?? recommendation.category}</Badge> : null}
                        <Badge tone={recommendation.priority === 'high' ? 'danger' : 'soft'}>{recommendation.priority} priority</Badge>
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
                      Evidence: {Math.round(recommendation.accuracy * 100)}% accuracy
                      {typeof recommendation.answered === 'number' ? ` on ${recommendation.answered} answered item${recommendation.answered === 1 ? '' : 's'}` : ''}.
                    </p>
                  ) : (
                    <p className="recommendation-card__basis">
                      <TrendingUp size={15} aria-hidden="true" />
                      Evidence: mastery sequence stops before {targetLevel} or needs consolidation.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="level-evidence-heading">
          <div className="section-heading">
            <div className="section-heading__main">
              <p className="eyebrow">Level evidence</p>
              <h2 id="level-evidence-heading">Where the sequence stopped</h2>
              <p className="section-heading__description">
                Every level needs at least 5 answered items and 70% accuracy; lower levels are prerequisites for higher ones.
              </p>
            </div>
          </div>
          <Card>
            <ul className="accuracy-list">
              {(result.levelAccuracy ?? []).map((entry) => (
                <li className="accuracy-row" key={entry.level}>
                  <div className="accuracy-row__head">
                    <LevelBadge level={entry.level} showName />
                    <span className="accuracy-row__value">{Math.round((entry.accuracy ?? 0) * 100)}%</span>
                  </div>
                  <ProgressBar value={(entry.accuracy ?? 0) * 100} srLabel={`${entry.level} accuracy`} />
                  <span className="accuracy-row__detail">
                    {entry.correct} of {entry.answered ?? 0} answered correct · {entry.unanswered ?? 0} unanswered
                    {entry.mastered ? ' · Mastered' : ` · ${entry.sufficientEvidence ? 'Below 70%' : 'Needs 5+ answered'}`}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </section>

        <InlineNotice tone="info">
          Recommendations describe where to practise next; they are not a guarantee of score improvement or an official CEFR/IELTS outcome. Use the full result to track changes across attempts.
        </InlineNotice>

        <div className="button-row">
          <Button to="/test">Take another test <ArrowRight size={17} aria-hidden="true" /></Button>
          <Button to="/results" variant="secondary">Compare attempts</Button>
        </div>
      </div>
    </div>
  );
}
