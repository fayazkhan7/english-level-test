import { ArrowRight, CircleAlert, Gauge, GraduationCap, ShieldAlert } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { PageIntro } from '../components/ui/PageIntro.jsx';
import { SectionHeading } from '../components/ui/SectionHeading.jsx';
import { InlineNotice } from '../components/ui/States.jsx';
import { IELTS_CEFR_RANGES, IELTS_DISCLAIMER, IELTS_SKILLS } from '../engine/ieltsEstimator.js';
import { CEFR_MASTERY_THRESHOLD, MIN_LEVEL_ITEMS } from '../engine/constants.js';

const RANGE_ROWS = [
  { level: 'A1', band: 'Not estimated', note: 'No defensible IELTS band is fabricated at this level.' },
  { level: 'A2', band: 'Not estimated', note: 'No defensible IELTS band is fabricated at this level.' },
  {
    level: 'B1',
    min: IELTS_CEFR_RANGES.B1.min,
    max: IELTS_CEFR_RANGES.B1.max,
    note: 'Indicative range only; midpoint rounded to the nearest half band.',
  },
  {
    level: 'B2',
    min: IELTS_CEFR_RANGES.B2.min,
    max: IELTS_CEFR_RANGES.B2.max,
    note: 'Indicative range only; midpoint rounded to the nearest half band.',
  },
  {
    level: 'C1',
    min: IELTS_CEFR_RANGES.C1.min,
    max: IELTS_CEFR_RANGES.C1.max,
    note: 'Indicative range only; midpoint rounded to the nearest half band.',
  },
  {
    level: 'C2',
    min: IELTS_CEFR_RANGES.C2.min,
    max: IELTS_CEFR_RANGES.C2.max,
    note: 'Indicative range only; midpoint rounded to the nearest half band.',
  },
];

export default function IeltsGuide() {
  return (
    <div className="page">
      <PageIntro
        eyebrow="IELTS Guide"
        title="What Lingua can — and cannot — say about IELTS"
        description="Lingua reports an indicative IELTS range mapped from your CEFR estimate. It never presents that range as an official IELTS score, and it leaves skills it cannot measure as Not assessed."
        actions={
          <div className="button-row">
            <Button to="/test">Start English Test <ArrowRight size={17} aria-hidden="true" /></Button>
            <Button to="/cefr" variant="secondary">Read CEFR Guide</Button>
          </div>
        }
      />

      <div className="container page-sections">
        <InlineNotice tone="warning">
          <strong>Important:</strong> {IELTS_DISCLAIMER}
        </InlineNotice>

        <section aria-labelledby="mapping-heading">
          <SectionHeading
            eyebrow="Indicative mapping"
            title="CEFR estimate to IELTS range"
            description="The mapping gives a range with explicit uncertainty. A midpoint is rounded to the nearest half band only when the full range is shown alongside it."
            id="mapping-heading"
          />
          <div className="table-wrap table-wrap--responsive">
            <table className="data-table">
              <caption className="sr-only">Indicative IELTS ranges for CEFR levels</caption>
              <thead>
                <tr>
                  <th scope="col">CEFR level</th>
                  <th scope="col">Indicative IELTS range</th>
                  <th scope="col">Rounded midpoint</th>
                  <th scope="col">Notes</th>
                </tr>
              </thead>
              <tbody>
                {RANGE_ROWS.map((row) => {
                  const hasRange = typeof row.min === 'number';
                  const midpoint = hasRange ? Math.round(((row.min + row.max) / 2 + Number.EPSILON) * 2) / 2 : null;
                  const uncertainty = hasRange ? (row.max - row.min) / 2 : null;
                  return (
                    <tr key={row.level}>
                      <th scope="row"><span className={`table-level table-level--${row.level.toLowerCase()}`}>{row.level}</span></th>
                      <td>
                        {hasRange ? (
                          <Badge tone="info">{row.min.toFixed(1)}–{row.max.toFixed(1)}</Badge>
                        ) : (
                          <Badge tone="soft">Not estimated</Badge>
                        )}
                      </td>
                      <td>{hasRange ? `${midpoint.toFixed(1)} ± ${uncertainty.toFixed(2)}` : '—'}</td>
                      <td>{row.note}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mobile-cards">
            {RANGE_ROWS.map((row) => {
              const hasRange = typeof row.min === 'number';
              const midpoint = hasRange ? Math.round(((row.min + row.max) / 2 + Number.EPSILON) * 2) / 2 : null;
              const uncertainty = hasRange ? (row.max - row.min) / 2 : null;
              return (
                <article className="mobile-card" key={row.level}>
                  <div className="mobile-card__head">
                    <span className={`table-level table-level--${row.level.toLowerCase()}`}>{row.level}</span>
                    {hasRange ? (
                      <Badge tone="info">{row.min.toFixed(1)}–{row.max.toFixed(1)}</Badge>
                    ) : (
                      <Badge tone="soft">Not estimated</Badge>
                    )}
                  </div>
                  <dl className="mobile-card__row">
                    <dt>Rounded midpoint</dt>
                    <dd>{hasRange ? `${midpoint.toFixed(1)} ± ${uncertainty.toFixed(2)}` : '—'}</dd>
                  </dl>
                  <dl className="mobile-card__row">
                    <dt>Notes</dt>
                    <dd>{row.note}</dd>
                  </dl>
                </article>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="skills-heading">
          <SectionHeading
            eyebrow="Skill coverage"
            title="All four IELTS skills are Not assessed"
            description="Lingua's 50 questions cover grammar, vocabulary, sentence structure, and sentence-level comprehension. That is not the same as an IELTS section."
            id="skills-heading"
          />
          <div className="guide-grid">
            {IELTS_SKILLS.map((item) => (
              <Card key={item.skill}>
                <CardHeader icon={GraduationCap} title={item.skill} description={item.status} />
                <p>{item.note}</p>
                <Badge tone="soft">Not assessed</Badge>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="confidence-heading">
          <SectionHeading
            eyebrow="Confidence"
            title="How the range is qualified"
            description="Confidence in the IELTS guidance is based on four factors, one of which — direct skill evidence — is always zero here."
            id="confidence-heading"
          />
          <div className="guide-grid guide-grid--two">
            <Card>
              <CardHeader icon={Gauge} title="What raises or lowers confidence" />
              <ul className="check-list">
                <li><span><strong>Answered count</strong> More answered items increase the evidence base; unanswered items reduce it.</span></li>
                <li><span><strong>Difficulty coverage</strong> Having at least {MIN_LEVEL_ITEMS} answered items across CEFR levels improves coverage. Placement also requires {Math.round(CEFR_MASTERY_THRESHOLD * 100)}% accuracy per level with prerequisites.</span></li>
                <li><span><strong>Consistency</strong> A clean mastery sequence (strong lower levels, no erratic contradictions) is more trustworthy than scattered correct answers.</span></li>
                <li><span><strong>Skill evidence</strong> No Listening, Reading, Writing, or Speaking tasks exist in Lingua, so this factor is 0% and caps confidence.</span></li>
              </ul>
            </Card>
            <Card>
              <CardHeader icon={ShieldAlert} title="Limitations to keep in mind" />
              <ul className="limitation-list">
                <li>No official IELTS score, certificate, or section band is produced.</li>
                <li>Listening, Reading, Writing, and Speaking are all outside scope and shown as Not assessed.</li>
                <li>A1 and A2 results receive no IELTS range at all rather than fabricated precision.</li>
                <li>Test format, timing, and item types differ from IELTS; test-day performance is not measured.</li>
                <li>Use the range only as a rough learning indicator and take an official IELTS test if you need a verified score.</li>
              </ul>
            </Card>
          </div>
        </section>

        <section aria-labelledby="formula-heading">
          <SectionHeading
            eyebrow="Method"
            title="How the range is calculated"
            description="No unsupported adjustments are added to a base band. The range comes from the CEFR placement rule."
            id="formula-heading"
          />
          <Card>
            <ol className="method-steps">
              <li>
                <strong>1. Establish the CEFR estimate.</strong>
                At every CEFR level, require at least {MIN_LEVEL_ITEMS} answered items and at least {Math.round(CEFR_MASTERY_THRESHOLD * 100)}% accuracy (correct ÷ answered). All lower levels must be mastered before a higher level is awarded.
              </li>
              <li>
                <strong>2. Map to a range.</strong>
                B1 → 4.0–5.0, B2 → 5.5–6.5, C1 → 7.0–8.0, C2 → 8.5–9.0. A1/A2 → Not estimated.
              </li>
              <li>
                <strong>3. Report midpoint with uncertainty.</strong>
                The midpoint of the range is rounded to the nearest half band, and is always displayed with the explicit range and ± uncertainty.
              </li>
              <li>
                <strong>4. Qualify confidence.</strong>
                Confidence is computed from answered count, difficulty coverage, consistency, and skill evidence. Because skill evidence is absent, confidence cannot be high.
              </li>
            </ol>
            <InlineNotice tone="info">
              <CircleAlert size={16} aria-hidden="true" /> IELTS range adjustments from overall accuracy, lower-level fragility, or arbitrary ±0.5 band shifts are intentionally not used.
            </InlineNotice>
          </Card>
        </section>
      </div>
    </div>
  );
}
