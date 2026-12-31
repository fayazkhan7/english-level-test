import {
  CATEGORIES,
  LEVELS,
  QUESTION_COUNTS,
  QUESTION_TIME_MS,
  STAGES,
  STAGE_INFO,
  TIMER_MODES,
  TOTAL_QUESTIONS,
  VERSION_COUNT,
  getQuestionTimeMs,
  getStageForLevel,
} from './constants.js';
import { isActiveQuestion, normalizeQuestionMetadata } from './itemDifficulty.js';
import { createRandom, shuffleItems } from '../utils/random.js';
import { A1_QUESTIONS, A2_QUESTIONS, B1_QUESTIONS, B2_QUESTIONS, C1_QUESTIONS, C2_QUESTIONS } from '../data/questions/index.js';
import { scoreAttempt } from './scoringEngine.js';

function normalizeBank(questions) {
  return questions.filter(isActiveQuestion).map(normalizeQuestionMetadata);
}

export const QUESTION_BANK = {
  A1: normalizeBank(A1_QUESTIONS),
  A2: normalizeBank(A2_QUESTIONS),
  B1: normalizeBank(B1_QUESTIONS),
  B2: normalizeBank(B2_QUESTIONS),
  C1: normalizeBank(C1_QUESTIONS),
  C2: normalizeBank(C2_QUESTIONS),
};

export const ALL_QUESTIONS = LEVELS.flatMap((level) => QUESTION_BANK[level]);

function normalizeStem(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/\(\s*item\s+\d+\s*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function contentSignature(question) {
  return `${normalizeStem(question.question)}|${(question.options ?? []).map(normalizeStem).join('|')}`;
}

// Exams only use self-contained, single-sentence prompts: no reading passages and no
// multi-sentence context blocks. Sentence-comparison items are kept because their two
// sentences are the explicit comparison stimulus, not a paragraph.
export function isEligibleExamQuestion(question) {
  if (!question || typeof question !== 'object') return false;
  if (question.active === false) return false;
  if (question.passage) return false;
  const prompt = String(question.question ?? '').trim();
  if (!prompt) return false;
  const sentenceBreaks = prompt.match(/[.!?]+["'’”)\]]*(?=\s+[A-Z0-9"'“])/g);
  return !sentenceBreaks || sentenceBreaks.length === 0;
}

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

export function randomizeQuestion(question, random = Math.random) {
  const order = shuffleItems(question.options.map((_, index) => index), random);
  const options = order.map((index) => question.options[index]);
  const oldCorrectIndex = question.correctIndex;
  const correctIndex = order.indexOf(oldCorrectIndex);

  if (correctIndex < 0 || correctIndex >= options.length) {
    throw new Error(`Invalid correct index for question ${question.id}.`);
  }

  return {
    ...question,
    options,
    correctIndex,
  };
}

export function validateExam(exam) {
  const errors = [];

  if (!exam || typeof exam !== 'object') {
    return { valid: false, errors: ['Exam is missing.'] };
  }

  if (!Array.isArray(exam.questions) || exam.questions.length !== TOTAL_QUESTIONS) {
    errors.push(`Expected ${TOTAL_QUESTIONS} questions, found ${exam.questions?.length ?? 0}.`);
    return { valid: false, errors };
  }

  for (const level of LEVELS) {
    const count = exam.questions.filter((question) => question.level === level).length;
    if (count !== QUESTION_COUNTS[level]) {
      errors.push(`Level ${level} has ${count} questions, expected ${QUESTION_COUNTS[level]}.`);
    }
  }

  const ids = new Set();
  const signatures = new Map();
  for (const question of exam.questions) {
    if (!question.id || ids.has(question.id)) {
      errors.push(`Duplicate or missing question id: ${question.id}.`);
    }
    ids.add(question.id);

    const signature = contentSignature(question);
    if (signatures.has(signature)) {
      errors.push(`Question ${question.id} repeats the content of ${signatures.get(signature)}.`);
    } else {
      signatures.set(signature, question.id);
    }

    if (!LEVELS.includes(question.level)) errors.push(`Invalid level on ${question.id}.`);
    if (!CATEGORIES.includes(question.category)) errors.push(`Invalid category on ${question.id}.`);
    if (question.active === false) errors.push(`Question ${question.id} is inactive.`);
    if (!Number.isFinite(Number(question.difficultyParameter))) {
      errors.push(`Question ${question.id} is missing a difficultyParameter.`);
    }
    if (!Array.isArray(question.options) || question.options.length < 2) {
      errors.push(`Question ${question.id} must have at least 2 options.`);
    }
    if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex >= (question.options?.length ?? 0)) {
      errors.push(`Question ${question.id} has an invalid correctIndex.`);
    }
    if (typeof question.explanation !== 'string' || question.explanation.trim().length === 0) {
      errors.push(`Question ${question.id} is missing an explanation.`);
    }
    if (question.type === 'sentence-comparison' && !question.comparison) {
      errors.push(`Comparison question ${question.id} is missing comparison data.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function getLevelDistribution(exam) {
  return Object.fromEntries(LEVELS.map((level) => [level, exam.questions.filter((q) => q.level === level).length]));
}

export function createAttempt(exam, now = new Date()) {
  const validation = validateExam(exam);
  if (!validation.valid) {
    throw new Error(`Cannot start an invalid exam: ${validation.errors.join(' ')}`);
  }

  return {
    examId: exam.examId,
    version: exam.version,
    timerMode: exam.timerMode ?? 'standard',
    startedAt: new Date(now).toISOString(),
    questionTimeMs: exam.questionTimeMs,
    questions: exam.questions.map((question) => ({
      ...question,
      selectedIndex: null,
      answered: false,
      answeredAt: null,
      deadline: null,
      timedOut: false,
    })),
    currentIndex: 0,
    status: 'in-progress',
    submittedAt: null,
    result: null,
  };
}

export function ensureDeadline(attempt, index, now) {
  const question = attempt.questions[index];
  if (!question || question.deadline !== null) return attempt;
  const timeLimitMs = question.timeLimitMs ?? attempt.questionTimeMs ?? QUESTION_TIME_MS;
  const questions = attempt.questions.slice();
  questions[index] = { ...question, deadline: new Date(now).getTime() + timeLimitMs };
  return { ...attempt, questions };
}

export function revealQuestion(attempt, index, now = new Date()) {
  if (attempt.status !== 'in-progress') return attempt;
  const timestamp = new Date(now).getTime();
  if (index < 0 || index >= attempt.questions.length) return attempt;

  let nextAttempt = ensureDeadline(attempt, index, timestamp);
  const question = nextAttempt.questions[index];

  if (question.deadline !== null && question.deadline <= timestamp && !question.answered) {
    const questions = nextAttempt.questions.slice();
    questions[index] = { ...question, selectedIndex: null, answered: false, timedOut: true };
    const nextIndex = Math.min(index + 1, attempt.questions.length - 1);
    if (nextIndex === index) {
      return submitAttempt({ ...nextAttempt, questions }, timestamp);
    }
    nextAttempt = ensureDeadline({ ...nextAttempt, questions }, nextIndex, timestamp);
    return { ...nextAttempt, currentIndex: nextIndex };
  }

  return { ...nextAttempt, currentIndex: index };
}

export function answerQuestion(attempt, index, optionIndex, now = new Date()) {
  if (attempt.status !== 'in-progress') return attempt;
  const question = attempt.questions[index];
  if (!question || question.timedOut) return attempt;
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= question.options.length) return attempt;

  const questions = attempt.questions.slice();
  questions[index] = {
    ...question,
    selectedIndex: optionIndex,
    answered: true,
    answeredAt: new Date(now).toISOString(),
  };

  return { ...attempt, questions };
}

export function moveTo(attempt, index, now = new Date()) {
  if (attempt.status !== 'in-progress') return attempt;
  if (index < 0 || index >= attempt.questions.length) return attempt;
  return revealQuestion(attempt, index, now);
}

export function nextQuestion(attempt, now = new Date()) {
  return moveTo(attempt, attempt.currentIndex + 1, now);
}

export function previousQuestion(attempt, now = new Date()) {
  return moveTo(attempt, attempt.currentIndex - 1, now);
}

export function timeoutQuestion(attempt, now = new Date()) {
  if (attempt.status !== 'in-progress') return attempt;
  const timestamp = new Date(now).getTime();
  const current = attempt.questions[attempt.currentIndex];
  if (!current) return attempt;

  let questions = attempt.questions;
  if (!current.answered) {
    questions = questions.slice();
    questions[attempt.currentIndex] = {
      ...current,
      selectedIndex: null,
      answered: false,
      timedOut: true,
    };
  }

  const isLast = attempt.currentIndex === attempt.questions.length - 1;
  if (isLast) {
    return submitAttempt({ ...attempt, questions }, now);
  }

  const nextIndex = attempt.currentIndex + 1;
  const withNext = ensureDeadline({ ...attempt, questions }, nextIndex, timestamp);
  return { ...withNext, currentIndex: nextIndex };
}

export function submitAttempt(attempt, now = new Date()) {
  // Idempotent submission: an already-scored attempt is returned untouched so
  // double clicks, timer callbacks, and re-renders cannot score it twice.
  if (attempt.status === 'submitted' && attempt.result) return attempt;
  if (attempt.result) {
    return {
      ...attempt,
      status: 'submitted',
      submittedAt: attempt.submittedAt ?? new Date(now).toISOString(),
    };
  }

  const result = scoreAttempt(attempt, new Date(now));
  return {
    ...attempt,
    status: 'submitted',
    submittedAt: new Date(now).toISOString(),
    result,
  };
}

export function getAnsweredCount(attempt) {
  return attempt.questions.filter((question) => question.answered).length;
}

export function getUnansweredCount(attempt) {
  return attempt.questions.filter((question) => !question.answered).length;
}

export function getExamVersionSeed(version, rotation = 0) {
  return `${version}:${rotation}`;
}
