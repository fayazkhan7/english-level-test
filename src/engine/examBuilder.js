import {
  LEVELS,
  QUESTION_COUNTS,
  QUESTION_TIME_MS,
  STAGE_INFO,
  STAGES,
  TIMER_MODES,
  TOTAL_QUESTIONS,
  VERSION_COUNT,
  getQuestionTimeMs,
  getStageForLevel,
} from './constants.js';
import { createRandom, shuffleItems } from '../utils/random.js';
import { ALL_QUESTIONS, normalizeBank } from './questionBank.js';
import {
  contentSignature,
  isEligibleExamQuestion,
  normalizeStem,
  randomizeQuestion,
} from './examinationEngine.js';

function takeNext(pool, predicate, picked, pickedIds, usedStems, signatures) {
  for (const question of pool) {
    if (pickedIds.has(question.id)) continue;
    if (!predicate(question)) continue;
    const signature = contentSignature(question);
    if (signatures.has(signature)) continue;
    picked.push(question);
    pickedIds.add(question.id);
    signatures.add(signature);
    usedStems.add(normalizeStem(question.question));
    return true;
  }
  return false;
}

function selectLevelQuestions(pool, count, random, usedStems, signatures, excludedIds) {
  const shuffled = shuffleItems(pool, random);
  const picked = [];
  const pickedIds = new Set();

  // Pass 1: fresh stem across the whole exam and not seen in recent attempts.
  while (picked.length < count) {
    const ok = takeNext(
      shuffled,
      (q) => !excludedIds.has(q.id) && !usedStems.has(normalizeStem(q.question)),
      picked, pickedIds, usedStems, signatures,
    );
    if (!ok) break;
  }
  // Pass 2: allow a repeated stem if the bank is too small, but still avoid recent items.
  while (picked.length < count) {
    const ok = takeNext(shuffled, (q) => !excludedIds.has(q.id), picked, pickedIds, usedStems, signatures);
    if (!ok) break;
  }
  // Pass 3: last resort - enough unique questions to honour the level quota.
  while (picked.length < count) {
    const ok = takeNext(shuffled, () => true, picked, pickedIds, usedStems, signatures);
    if (!ok) break;
  }

  if (picked.length < count) {
    throw new Error(`Could not select ${count} eligible questions for this level.`);
  }

  return shuffleItems(picked, random);
}

export function createExam({
  version,
  seed,
  bank = ALL_QUESTIONS,
  excludeIds = [],
  timerMode = 'standard',
  now = new Date(),
} = {}) {
  if (!Number.isInteger(version) || version < 1 || version > VERSION_COUNT) {
    throw new Error(`Version must be an integer between 1 and ${VERSION_COUNT}.`);
  }
  if (!TIMER_MODES.includes(timerMode)) {
    throw new Error(`Unknown timer mode: ${timerMode}.`);
  }

  const activeBank = normalizeBank(Array.isArray(bank) ? bank : []);
  const random = createRandom(seed ?? `${version}:${now.getTime()}`);
  const excluded = new Set(Array.isArray(excludeIds) ? excludeIds : []);
  const usedStems = new Set();
  const signatures = new Set();
  const grouped = {};

  for (const level of LEVELS) {
    const pool = activeBank.filter((question) => question.level === level && isEligibleExamQuestion(question));
    if (pool.length < QUESTION_COUNTS[level]) {
      throw new Error(`Not enough active single-sentence ${level} questions in the bank: need ${QUESTION_COUNTS[level]}, found ${pool.length}.`);
    }
    grouped[level] = selectLevelQuestions(
      pool, QUESTION_COUNTS[level], random, usedStems, signatures, excluded,
    );
  }

  // Order: basic (A1, A2) -> medium (B1, B2) -> hard (C1, C2).
  const ordered = STAGES.flatMap((stage) =>
    STAGE_INFO[stage].levels.flatMap((level) => grouped[level]),
  );

  const questions = ordered.map((question) => randomizeQuestion({
    ...question,
    stage: getStageForLevel(question.level),
    timeLimitMs: getQuestionTimeMs(question.level, timerMode),
  }, random));

  if (questions.length !== TOTAL_QUESTIONS) {
    throw new Error(`Exam must contain ${TOTAL_QUESTIONS} questions, found ${questions.length}.`);
  }

  const distribution = Object.fromEntries(LEVELS.map((level) => [level, questions.filter((q) => q.level === level).length]));

  return {
    examId: `exam-${now.getTime()}-${version}-${Math.floor(random() * 1e9)}`,
    version,
    versionSeed: seed ?? null,
    timerMode,
    createdAt: new Date(now).toISOString(),
    questionTimeMs: QUESTION_TIME_MS,
    questions,
    distribution,
  };
}
