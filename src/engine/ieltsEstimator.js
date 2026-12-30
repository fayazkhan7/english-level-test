import { LEVELS, MIN_LEVEL_ITEMS } from './constants.js';

export const IELTS_CEFR_RANGES = Object.freeze({
  B1: Object.freeze({ min: 4.0, max: 5.0 }),
  B2: Object.freeze({ min: 5.5, max: 6.5 }),
  C1: Object.freeze({ min: 7.0, max: 8.0 }),
  C2: Object.freeze({ min: 8.5, max: 9.0 }),
});

export const IELTS_DISCLAIMER =
  'This is an indicative range only, mapped from a CEFR estimate produced by a 50-question grammar, vocabulary, and sentence-level assessment. It is not an official IELTS score and does not replace the IELTS examination.';

export const IELTS_SKILLS = Object.freeze([
  Object.freeze({ skill: 'Listening', status: 'Not assessed', note: 'No audio or listening tasks are included.' }),
  Object.freeze({ skill: 'Reading', status: 'Not assessed', note: 'No IELTS-style reading passages or question types are included.' }),
  Object.freeze({ skill: 'Writing', status: 'Not assessed', note: 'No extended writing or Task 1/Task 2 performance is assessed.' }),
  Object.freeze({ skill: 'Speaking', status: 'Not assessed', note: 'No spoken interview or pronunciation assessment is included.' }),
]);

export function roundToNearestHalf(value) {
  if (!Number.isFinite(Number(value))) return null;
  return Math.round((Number(value) + Number.EPSILON) * 2) / 2;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function buildConfidence({ levelAccuracy, answered, total, consistency, skillEvidence }) {
  const answerFactor = clamp(answered / 50, 0, 1);
  const levels = Array.isArray(levelAccuracy) ? levelAccuracy : [];
  const levelsWithEvidence = LEVELS.filter((level) => {
    const entry = levels.find((item) => item.level === level);
    return Number(entry?.answered ?? 0) >= MIN_LEVEL_ITEMS;
  }).length;
  const difficultyCoverage = levelsWithEvidence / LEVELS.length;
  const completion = total > 0 ? clamp(answered / total, 0, 1) : 0;
  const consistencyFactor = clamp(consistency, 0, 1);
  const skillFactor = clamp(skillEvidence, 0, 1);

  const score = Math.round(
    (answerFactor * 0.30
      + difficultyCoverage * 0.25
      + consistencyFactor * 0.25
      + skillFactor * 0.20) * 100,
  );

  let label = 'insufficient';
  if (score >= 45) label = 'moderate';
  if (score >= 20 && score < 45) label = 'low';
  if (score >= 75 && skillFactor >= 0.5) label = 'high';

  return {
    label,
    score,
    factors: {
      answered,
      total,
      answerCoverage: Number(answerFactor.toFixed(3)),
      completion: Number(completion.toFixed(3)),
      difficultyCoverage: Number(difficultyCoverage.toFixed(3)),
      levelsWithEvidence,
      consistency: Number(consistencyFactor.toFixed(3)),
      skillEvidence: Number(skillFactor.toFixed(3)),
    },
  };
}

/**
 * IELTS guidance is derived from the CEFR estimate as an explicit band range.
 * A1/A2 deliberately return no band rather than inventing false precision.
 */
export function estimateIelts({
  estimatedLevel,
  levelAccuracy = [],
  consistency = 0.8,
  answered,
  total,
} = {}) {
  const levels = Array.isArray(levelAccuracy) ? levelAccuracy : [];
  const answeredCount = Number.isFinite(Number(answered))
    ? Number(answered)
    : levels.reduce((sum, entry) => sum + Number(entry.answered ?? 0), 0);
  const totalQuestions = Number.isFinite(Number(total))
    ? Number(total)
    : levels.reduce((sum, entry) => sum + Number(entry.total ?? 0), 0);

  // This assessment has no direct IELTS skill tasks.
  const confidence = buildConfidence({
    levelAccuracy: levels,
    answered: answeredCount,
    total: totalQuestions,
    consistency,
    skillEvidence: 0,
  });

  const mapping = IELTS_CEFR_RANGES[estimatedLevel] ?? null;
  const limitations = [
    'Listening, Reading, Writing, and Speaking are not assessed; all four are reported as Not assessed.',
    'The test measures grammar, vocabulary, sentence structure, and sentence-level comprehension only.',
    'This is a CEFR-mapped indicative range, not an IELTS section-by-section band score.',
    'Confidence is capped by the absence of direct speaking, writing, listening, and IELTS reading evidence.',
  ];

  if (!mapping) {
    return {
      available: false,
      estimatedLevel: estimatedLevel ?? null,
      band: null,
      range: null,
      display: 'Not estimated',
      midpoint: null,
      uncertainty: null,
      confidence,
      skills: IELTS_SKILLS,
      limitations,
      rationale: [
        `${estimatedLevel ?? 'This CEFR level'} is below the B1–C2 range where this assessment can offer a defensible indicative IELTS band.`,
        'No precise band is fabricated for A1 or A2.',
      ],
      disclaimer: IELTS_DISCLAIMER,
    };
  }

  const midpoint = (mapping.min + mapping.max) / 2;
  const indicativeBand = roundToNearestHalf(midpoint);
  const uncertainty = (mapping.max - mapping.min) / 2;

  return {
    available: true,
    estimatedLevel,
    band: indicativeBand,
    range: { min: mapping.min, max: mapping.max },
    midpoint: Number(midpoint.toFixed(2)),
    uncertainty: Number(uncertainty.toFixed(2)),
    display: `${mapping.min.toFixed(1)}–${mapping.max.toFixed(1)} (indicative midpoint ${indicativeBand.toFixed(1)})`,
    confidence,
    skills: IELTS_SKILLS,
    limitations,
    rationale: [
      `Indicative IELTS range for CEFR ${estimatedLevel}: ${mapping.min.toFixed(1)}–${mapping.max.toFixed(1)}.`,
      `The midpoint ${midpoint.toFixed(2)} is rounded to the nearest half band (${indicativeBand.toFixed(1)}) only alongside the explicit range and uncertainty of ±${uncertainty.toFixed(2)}.`,
    ],
    disclaimer: IELTS_DISCLAIMER,
  };
}
