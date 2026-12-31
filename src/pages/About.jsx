import { ArrowRight, BookOpen, Brain, CheckCircle2, Database, FileText, Layers, Mail, ShieldCheck } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { PageIntro } from '../components/ui/PageIntro.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { InlineNotice } from '../components/ui/States.jsx';
import { LogoMark } from '../components/brand/Logo.jsx';
import {
  CEFR_MASTERY_THRESHOLD,
  LEVELS,
  MIN_LEVEL_ITEMS,
  QUESTION_COUNTS,
  QUESTION_TIME_SCHEDULE_LABEL,
  TOTAL_QUESTIONS,
  VERSION_COUNT,
} from '../engine/constants.js';

const MEASUREMENT_AREAS = [
  {
    icon: Brain,
    title: 'Grammar',
    text: 'Tense and aspect, articles, prepositions, modals, conditionals, passive voice, reported speech, and sentence correction.',
  },
  {
    icon: Layers,
    title: 'Vocabulary',
    text: 'Word meaning, collocation, word choice, phrasal verbs, and the precision needed at higher CEFR levels.',
  },
  {
    icon: FileText,
    title: 'Sentence structure',
    text: 'Word order, clause structure, agreement, focus, and clarity in single-sentence items and sentence comparisons.',
  },
  {
    icon: BookOpen,
    title: 'Comprehension',
    text: 'Understanding single-sentence context, instructions, and the relationship between similar sentences.',
  },
];

const SCORING_STEPS = [
  'Overall accuracy is correct ÷ answered (C/N). Unanswered questions are never counted as correct and never receive negative marking.',
  `A CEFR level is mastered only when at least ${MIN_LEVEL_ITEMS} items at that level are answered and at least ${Math.round(CEFR_MASTERY_THRESHOLD * 100)}% of them are correct.`,
  'Lower levels are prerequisites: a higher level cannot be awarded until every lower level is mastered. If A1 mastery is not established, Lingua reports the A1 floor as provisional rather than inventing a pre-A1 label.',
  'IELTS guidance is an indicative range mapped from the CEFR estimate: B1 4.0–5.0, B2 5.5–6.5, C1 7.0–8.0, C2 8.5–9.0. A1/A2 get no fabricated band.',
  'Listening, Reading, Writing, and Speaking are Not assessed. The IELTS confidence score reflects answered count, difficulty coverage, consistency, and the absence of direct skill evidence.',
  'Difficulty parameters are provisional design priors used for ordering and supplementary Rasch-style evidence; they are not calibrated IRT parameters and do not replace the mastery rule.',
];

export default function About() {
  return (
    <div className="page">
      <PageIntro
        eyebrow="About Lingua"
        title="A transparent, local-first English assessment"
        description="Lingua is a static self-assessment tool built around the CEFR framework. It explains how scores, level estimates, indicative IELTS ranges, and recommendations are produced so you can interpret the result responsibly."
        aside={
          <div className="about-brand-card">
            <LogoMark size={44} />
            <div>
              <strong>Lingua</strong>
              <span>English assessment by Fayyaz Khan</span>
            </div>
            <Badge tone="info">Local-first · No account</Badge>
          </div>
        }
      />

      <div className="container page-sections">
        <section className="about-section" id="purpose" aria-labelledby="purpose-heading">
          <div>
            <p className="eyebrow">Purpose</p>
            <h2 id="purpose-heading">Why Lingua exists</h2>
          </div>
          <div className="about-prose">
            <p>
              Many learners want a quick, honest indication of their current English level without paying
              for an official test or creating an account. Lingua provides a structured 50-question
              assessment covering grammar, vocabulary, sentence structure, and comprehension across all
              six CEFR levels, then turns the evidence into a CEFR estimate, an indicative IELTS range,
              a full answer review, and data-driven learning recommendations.
            </p>
            <p>
              Lingua is intended as a learning and self-assessment tool. It is not an accredited
              certification body, does not issue official language certificates, and does not replace an
              official CEFR or IELTS examination. The project is created and maintained by Fayyaz Khan.
            </p>
          </div>
          <div className="info-grid">
            {MEASUREMENT_AREAS.map((item) => {
              const Icon = item.icon;
              return (
                <div className="info-item" key={item.title}>
                  <Icon size={20} className="info-item__icon" aria-hidden="true" />
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="about-section" id="format" aria-labelledby="format-heading">
          <div>
            <p className="eyebrow">Test format</p>
            <h2 id="format-heading">Fifty questions across six levels</h2>
          </div>
          <div className="about-prose">
            <p>
              Every attempt draws {TOTAL_QUESTIONS} active single-sentence questions in a fixed CEFR
              distribution. Questions are ordered from basic to hard and each question has a countdown
              timer. You can change an answer while its timer is running, and the timer continues while
              you navigate. Default timing is {QUESTION_TIME_SCHEDULE_LABEL}; an optional extended mode
              doubles those limits.
            </p>
          </div>
          <div className="doc-panel">
            <CardHeader icon={CheckCircle2} title="Exam configuration" />
            <ul className="method-list">
              <li><span>Questions per test</span><strong>{TOTAL_QUESTIONS}</strong></li>
              <li><span>Question versions</span><strong>{VERSION_COUNT}</strong></li>
              <li><span>Options per question</span><strong>4, one correct answer</strong></li>
              <li><span>Default time per question</span><strong>{QUESTION_TIME_SCHEDULE_LABEL}</strong></li>
              <li><span>Question bank</span><strong>540 active structured items</strong></li>
              <li><span>Submission</span><strong>Manual confirmation; auto-submit at final expiry</strong></li>
            </ul>
            <div className="threshold-table" aria-label="Questions per CEFR level">
              {LEVELS.map((level) => (
                <div key={level}>
                  <span>{level}</span>
                  <strong>{QUESTION_COUNTS[level]}</strong>
                  <small>questions</small>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="about-section" id="scoring" aria-labelledby="scoring-heading">
          <div>
            <p className="eyebrow">Scoring</p>
            <h2 id="scoring-heading">Evidence across the staircase, not a single cut-off</h2>
          </div>
          <div className="about-prose">
            <p>
              A high percentage on easy items is not enough to claim an advanced level. Placement is
              based on level-by-level mastery, where lower levels are prerequisites for higher ones.
            </p>
          </div>
          <Card>
            <ol className="method-steps">
              {SCORING_STEPS.map((step, index) => (
                <li key={step}><strong>{index + 1}.</strong> {step}</li>
              ))}
            </ol>
            <InlineNotice tone="info">
              A percentile or official CEFR rating cannot be derived from a short multiple-choice test.
              Lingua reports uncertainty, evidence coverage, and confidence rather than false precision.
            </InlineNotice>
          </Card>
        </section>

        <section className="about-section" id="privacy" aria-labelledby="privacy-heading">
          <div>
            <p className="eyebrow">Privacy & data</p>
            <h2 id="privacy-heading">Everything stays in your browser</h2>
          </div>
          <div className="about-prose">
            <p>
              Lingua has no account system, no server, and no analytics. Your results, unfinished attempt,
              and preferences are saved only in this browser on this device. You can delete individual
              attempts or clear all history from My Results or Settings. No personal information is
              collected or transmitted.
            </p>
          </div>
          <div className="guide-grid guide-grid--two">
            <Card>
              <CardHeader icon={Database} title="Saved in this browser" description="Your data stays on this device and is never uploaded." />
              <ul className="check-list">
                <li><span><strong>History</strong> Up to 50 saved attempts for review and comparison.</span></li>
                <li><span><strong>Draft</strong> One unfinished attempt so answers survive reloads.</span></li>
                <li><span><strong>Settings</strong> Theme, animation preference, and timer mode.</span></li>
              </ul>
            </Card>
            <Card>
              <CardHeader icon={ShieldCheck} title="Works fully in your browser" description="No server-side processing is required." />
              <p>
                Lingua is delivered as static files, and every score, level estimate, and recommendation is
                calculated on your device. Pages and saved settings keep working when you return or refresh.
              </p>
              <div className="button-row">
                <Button to="/test" size="sm">Start English Test <ArrowRight size={16} aria-hidden="true" /></Button>
                <Button to="/ielts" size="sm" variant="secondary">IELTS Guide</Button>
              </div>
            </Card>
          </div>
        </section>

        <section className="about-section" id="project" aria-labelledby="project-heading">
          <div>
            <p className="eyebrow">Contact</p>
            <h2 id="project-heading">Project & contact</h2>
          </div>
          <Card>
            <div className="about-contact">
              <div>
                <strong>Fayyaz Khan</strong>
                <span>Creator and maintainer of Lingua</span>
              </div>
              <a className="about-contact__mail" href="mailto:fayazkhanisf@gmail.com">
                <Mail size={17} aria-hidden="true" />
                fayazkhanisf@gmail.com
              </a>
            </div>
            <p className="about-contact__note">
              For feedback, corrections, or accessibility issues, email the address above. Lingua is an
              independent educational project and is not affiliated with IELTS, the British Council, IDP,
              Cambridge Assessment English, or the Council of Europe.
            </p>
          </Card>
        </section>
      </div>
    </div>
  );
}
