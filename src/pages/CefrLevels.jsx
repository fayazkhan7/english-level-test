import { useRef, useState } from 'react';
import { ArrowRight, BookOpen, Globe2 } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { LevelCard } from '../components/ui/LevelCard.jsx';
import { LevelScale } from '../components/ui/LevelScale.jsx';
import { PageIntro } from '../components/ui/PageIntro.jsx';
import { SectionHeading } from '../components/ui/SectionHeading.jsx';
import { InlineNotice } from '../components/ui/States.jsx';
import { CEFR_DETAILS } from '../data/cefrDetails.js';
import {
  LEVELS,
  LEVEL_INFO,
  QUESTION_COUNTS,
  QUESTION_TIME_SCHEDULE_LABEL,
  TOTAL_QUESTIONS,
  VERSION_COUNT,
} from '../engine/constants.js';

const TABLE_ROWS = LEVELS.map((level) => {
  const detail = CEFR_DETAILS[level];
  return {
    level,
    name: LEVEL_INFO[level].name,
    focus:
      level === 'A1' ? 'Basic forms and everyday vocabulary' :
      level === 'A2' ? 'Simple past/continuous and familiar situations' :
      level === 'B1' ? 'Connected speech, present perfect, and basic conditionals' :
      level === 'B2' ? 'Mixed conditionals, passive, and nuanced modals' :
      level === 'C1' ? 'Advanced cohesion, stance, and register' :
      'Subtle distinctions and near-native precision',
    example: detail.examples[0],
  };
});

export default function CefrLevels() {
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

  return (
    <div className="page">
      <PageIntro
        eyebrow="The CEFR framework"
        title="Six levels from beginner to proficient"
        description="The Common European Framework of Reference describes what learners can do at each stage. Lingua uses the same six levels to organise its question bank, scoring, and results."
        aside={
          <div className="staircase-panel">
            <div className="staircase-panel__head">
              <span className="staircase-panel__title">Global scale</span>
              <span className="staircase-panel__meta">{TOTAL_QUESTIONS} questions</span>
            </div>
            <LevelScale large showCounts label="CEFR levels and questions per level" />
            <p className="staircase-panel__note">
              Used by learners, teachers, and employers worldwide.
            </p>
          </div>
        }
      />

      <div className="container page-sections">
        <section className="cefr-definition" aria-labelledby="definition-heading">
          <div className="cefr-definition__icon" aria-hidden="true"><Globe2 size={26} /></div>
          <div>
            <h2 id="definition-heading">What is CEFR?</h2>
            <p>
              The CEFR is a voluntary framework published by the Council of Europe for describing language
              learning, teaching, and assessment. It defines six reference levels: A1 and A2 (breakthrough
              and elementary), B1 and B2 (intermediate and upper intermediate), and C1 and C2 (advanced and
              proficient). Each level describes what a learner can do rather than only how much grammar
              they have memorized.
            </p>
          </div>
        </section>

        <section aria-labelledby="levels-detail-heading">
          <SectionHeading
            eyebrow="Level details"
            title="What each level can do"
            description="Choose a level to explore grammar, vocabulary, communication, and example capabilities."
            id="levels-detail-heading"
          />
          <div className="cefr-tabs" role="tablist" aria-label="CEFR levels">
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
                  id={`cefr-tab-${level}`}
                  aria-selected={selected}
                  aria-controls={`cefr-panel-${level}`}
                  tabIndex={selected ? 0 : -1}
                  className={`cefr-tab cefr-tab--${level.toLowerCase()}`}
                  onClick={() => setActiveLevel(level)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                >
                  <span className="cefr-tab__level">{level}</span>
                  <span className="cefr-tab__name">{LEVEL_INFO[level].name}</span>
                </button>
              );
            })}
          </div>
          <div
            className="cefr-panel"
            id={`cefr-panel-${activeLevel}`}
            role="tabpanel"
            aria-labelledby={`cefr-tab-${activeLevel}`}
            tabIndex={0}
          >
            <LevelCard key={activeLevel} level={activeLevel} expanded showLink={false} />
          </div>
        </section>

        <section aria-labelledby="comparison-heading">
          <SectionHeading
            eyebrow="Comparison"
            title="At a glance"
            description="A quick overview of the typical focus and capability at each level."
            id="comparison-heading"
          />
          <div className="table-wrap table-wrap--responsive">
            <table className="data-table">
              <caption className="sr-only">Comparison of CEFR levels, focus, and example capabilities</caption>
              <thead>
                <tr>
                  <th scope="col">Level</th>
                  <th scope="col">Typical focus</th>
                  <th scope="col">Example capability</th>
                </tr>
              </thead>
              <tbody>
                {TABLE_ROWS.map((row) => (
                  <tr key={row.level}>
                    <td>
                      <span className={`table-level table-level--${row.level.toLowerCase()}`}>{row.level}</span>
                      <span className="table-level__name">{row.name}</span>
                    </td>
                    <td>{row.focus}</td>
                    <td>{row.example}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mobile-cards">
            {TABLE_ROWS.map((row) => (
              <article className="mobile-card" key={row.level}>
                <div className="mobile-card__head">
                  <span className={`table-level table-level--${row.level.toLowerCase()}`}>{row.level}</span>
                  <strong>{row.name}</strong>
                </div>
                <dl className="mobile-card__row">
                  <dt>Typical focus</dt>
                  <dd>{row.focus}</dd>
                </dl>
                <dl className="mobile-card__row">
                  <dt>Example capability</dt>
                  <dd>{row.example}</dd>
                </dl>
              </article>
            ))}
          </div>
        </section>

        <section className="cefr-use" aria-labelledby="test-use-heading">
          <div className="cefr-use__intro">
            <p className="eyebrow">How this test uses CEFR</p>
            <h2 id="test-use-heading">A level-aware assessment, not a level guess</h2>
            <p>
              Questions are tagged by CEFR level and by skill category. Every exam keeps a fixed distribution
              so that a result reflects performance across easy, familiar, and demanding material.
            </p>
            <div className="button-row">
              <Button to="/test">
                Take the test
                <ArrowRight size={18} aria-hidden="true" />
              </Button>
              <Button variant="secondary" to="/about#scoring">See scoring</Button>
            </div>
          </div>
          <dl className="cefr-facts">
            <div>
              <dt>Fixed distribution</dt>
              <dd>
                Every exam contains the same number of items per level:{' '}
                {LEVELS.map((level) => `${QUESTION_COUNTS[level]} ${level}`).join(', ')} — {TOTAL_QUESTIONS} in total.
              </dd>
            </div>
            <div>
              <dt>{VERSION_COUNT} test versions</dt>
              <dd>
                Each version draws a different set of single-sentence items from the bank while preserving
                the level distribution and the staged time limits ({QUESTION_TIME_SCHEDULE_LABEL}).
              </dd>
            </div>
            <div>
              <dt>Staircase estimation</dt>
              <dd>
                A level is mastered with at least 5 answered items at 70% accuracy. Every lower level must
                be mastered first, so performance on a few difficult items cannot by itself produce an
                advanced estimate.
              </dd>
            </div>
          </dl>
        </section>

        <section className="cefr-note" aria-labelledby="cefr-note-heading">
          <div className="cefr-note__body">
            <div className="cefr-note__icon" aria-hidden="true"><BookOpen size={24} /></div>
            <div>
              <h2 id="cefr-note-heading">About the framework</h2>
              <p>
                CEFR is a framework developed and recommended by the Council of Europe. This site is an
                independent assessment tool and is not affiliated with, endorsed by, or official for any
                test provider. Level descriptions are simplified for assessment and learning purposes.
              </p>
            </div>
          </div>
          <InlineNotice tone="info">
            Your estimated level is based on 50 multiple-choice questions and should be used as a learning
            indicator. For an official score, take a recognized exam.
          </InlineNotice>
        </section>

        <div className="cta-band">
          <div className="cta-band__content">
            <p className="eyebrow">Ready to find your level?</p>
            <h2>Start your English assessment</h2>
            <p>Take 50 questions across all six CEFR levels and receive a structured estimate.</p>
          </div>
          <div className="cta-band__actions">
            <Button to="/test" size="lg">
              Start your test
              <ArrowRight size={18} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
