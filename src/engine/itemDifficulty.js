import { DIFFICULTIES, LEVELS } from './constants.js';

/**
 * Provisional Rasch difficulty parameters used only for ordering, weighting, and
 * readiness for a future calibrated model. These values are design priors derived
 * from CEFR level and author-labelled difficulty; they are NOT empirical IRT
 * calibration estimates.
 */
export const PROVISIONAL_LEVEL_DIFFICULTY = {
  A1: -2.2,
  A2: -1.2,
  B1: -0.2,
  B2: 0.8,
  C1: 1.7,
  C2: 2.6,
};

export const PROVISIONAL_DIFFICULTY_OFFSETS = {
  easy: -0.35,
  medium: 0,
  hard: 0.35,
};

export const CALIBRATION_STATUS = 'provisional-uncalibrated';

export function getProvisionalDifficultyParameter(question) {
  const rawParameter = question?.difficultyParameter;
  const existing = rawParameter === null || rawParameter === undefined || rawParameter === ''
    ? NaN
    : Number(rawParameter);
  if (Number.isFinite(existing)) return existing;
  const level = LEVELS.includes(question?.level) ? question.level : 'A1';
  const difficulty = DIFFICULTIES.includes(question?.difficulty) ? question.difficulty : 'medium';
  const raw = PROVISIONAL_LEVEL_DIFFICULTY[level] + PROVISIONAL_DIFFICULTY_OFFSETS[difficulty];
  return Number(raw.toFixed(2));
}

/**
 * Small, transparent evidence weight for descriptive reporting. A hard item
 * carries slightly more weight than an easy item in the same CEFR band, but the
 * placement rule itself always uses the published 70% mastery threshold.
 */
export function getDifficultyWeight(question) {
  const difficulty = DIFFICULTIES.includes(question?.difficulty) ? question.difficulty : 'medium';
  if (difficulty === 'hard') return 1.15;
  if (difficulty === 'easy') return 0.85;
  return 1;
}

export function difficultyLabel(question) {
  const difficulty = DIFFICULTIES.includes(question?.difficulty) ? question.difficulty : 'medium';
  return difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
}

export function normalizeQuestionMetadata(question) {
  if (!question || typeof question !== 'object') return question;
  return {
    ...question,
    active: question.active !== false,
    difficultyParameter: getProvisionalDifficultyParameter(question),
  };
}

export function isActiveQuestion(question) {
  return Boolean(question && typeof question === 'object' && question.active !== false);
}
