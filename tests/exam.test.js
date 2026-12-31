import { describe, expect, test } from 'vitest';
import {
  answerQuestion,
  createAttempt,
  ensureDeadline,
  isEligibleExamQuestion,
  moveTo,
  nextQuestion,
  previousQuestion,
  submitAttempt,
  timeoutQuestion,
  validateExam,
} from '../src/engine/examinationEngine.js';
import { createExam } from '../src/engine/examBuilder.js';
import { QUESTION_BANK } from '../src/engine/questionBank.js';
import { validateQuestionBank } from '../src/engine/validation.js';
import {
  CATEGORIES,
  CEFR_MASTERY_THRESHOLD,
  LEVELS,
  MIN_LEVEL_ITEMS,
  QUESTION_COUNTS,
  STAGES,
  STAGE_INFO,
  TOTAL_QUESTIONS,
  getQuestionTimeMs,
  getStageForLevel,
} from '../src/engine/constants.js';
import {
  evaluateQuestion,
  normalizeSelectedIndex,
} from '../src/engine/questionEvaluator.js';
import {
  buildCategoryStats,
  buildLevelStats,
  calculateOverallScore,
  rankAreas,
} from '../src/engine/scoreCalculator.js';
import {
  evaluateLevelEvidence,
  estimateCefr,
} from '../src/engine/cefrEstimator.js';
import {
  IELTS_CEFR_RANGES,
  IELTS_SKILLS,
  estimateIelts,
  roundToNearestHalf,
} from '../src/engine/ieltsEstimator.js';
import { estimateProvisionalAbility } from '../src/engine/psychometricEngine.js';
import { scoreAttempt } from '../src/engine/scoringEngine.js';
import {
  buildRecommendations,
  getWeaknessSummary,
} from '../src/engine/recommendationEngine.js';
import {
  formatIeltsEstimate,
  formatPercent,
  formatResultSummary,
} from '../src/engine/resultFormatter.js';
import {
  CALIBRATION_STATUS,
  getProvisionalDifficultyParameter,
  isActiveQuestion,
  normalizeQuestionMetadata,
} from '../src/engine/itemDifficulty.js';
import A1_QUESTIONS from '../src/data/questions/a1.json';
import A2_QUESTIONS from '../src/data/questions/a2.json';
import B1_QUESTIONS from '../src/data/questions/b1.json';
import B2_QUESTIONS from '../src/data/questions/b2.json';
import C1_QUESTIONS from '../src/data/questions/c1.json';
import C2_QUESTIONS from '../src/data/questions/c2.json';

const ALL_QUESTIONS = [
  ...A1_QUESTIONS,
  ...A2_QUESTIONS,
  ...B1_QUESTIONS,
  ...B2_QUESTIONS,
  ...C1_QUESTIONS,
  ...C2_QUESTIONS,
];

function normalizeText(value) {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function makeLevelStats(overrides = {}) {
  return LEVELS.map((level) => {
    const total = overrides[level]?.total ?? QUESTION_COUNTS[level];
    const answered = overrides[level]?.answered ?? total;
    const correct = overrides[level]?.correct ?? answered;
    const incorrect = Math.max(0, answered - correct);
    const unanswered = Math.max(0, total - answered);
    return {
      level,
      total,
      answered,
      correct,
      incorrect,
      unanswered,
      accuracy: answered === 0 ? 0 : correct / answered,
      weightedAccuracy: answered === 0 ? 0 : correct / answered,
      meanDifficultyParameter: 0,
    };
  });
}

function makeAttemptWithAnswers(exam, answerForQuestion) {
  let attempt = createAttempt(exam);
  for (let index = 0; index < attempt.questions.length; index += 1) {
    const decision = answerForQuestion(attempt.questions[index], index);
    if (decision === 'unanswered') continue;
    const chosen = decision === 'correct'
      ? attempt.questions[index].correctIndex
      : (attempt.questions[index].correctIndex + 1) % 4;
    attempt = answerQuestion(attempt, index, chosen);
  }
  return attempt;
}

function submitWithAnswers(exam, answerForQuestion) {
  return submitAttempt(makeAttemptWithAnswers(exam, answerForQuestion)).result;
}

describe('question bank metadata and validation', () => {
  test('every question has the full structured metadata and the bank validates', () => {
    const result = validateQuestionBank(ALL_QUESTIONS);
    if (!result.valid) console.log('VALIDATION ERRORS:', result.errors);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.stats.total).toBe(540);
    for (const level of LEVELS) {
      expect(result.stats.perLevel[level]).toBe(90);
      expect(result.stats.activePerLevel[level]).toBe(90);
    }

    for (const question of ALL_QUESTIONS) {
      expect(typeof question.id).toBe('string');
      expect(typeof question.question).toBe('string');
      expect(question.options).toHaveLength(4);
      expect(Number.isInteger(question.correctIndex)).toBe(true);
      expect(question.correctIndex).toBeGreaterThanOrEqual(0);
      expect(question.correctIndex).toBeLessThan(4);
      expect(LEVELS).toContain(question.level);
      expect(CATEGORIES).toContain(question.category);
      expect(['easy', 'medium', 'hard']).toContain(question.difficulty);
      expect(typeof question.difficultyParameter).toBe('number');
      expect(Number.isFinite(question.difficultyParameter)).toBe(true);
      expect(question.active).toBe(true);
      expect(typeof question.explanation).toBe('string');
      expect(question.explanation.length).toBeGreaterThanOrEqual(20);
      expect('passage' in question).toBe(false);
      expect(isEligibleExamQuestion(question)).toBe(true);
    }
  });

  test('difficulty parameters map to provisional level prior and difficulty offset', () => {
    const easy = getProvisionalDifficultyParameter({ level: 'B1', difficulty: 'easy', difficultyParameter: null });
    const medium = getProvisionalDifficultyParameter({ level: 'B1', difficulty: 'medium' });
    const hard = getProvisionalDifficultyParameter({ level: 'B1', difficulty: 'hard' });
    expect(easy).toBe(-0.55);
    expect(medium).toBe(-0.2);
    expect(hard).toBe(0.15);
    expect(easy).toBeLessThan(medium);
    expect(medium).toBeLessThan(hard);
    expect(getProvisionalDifficultyParameter({ level: 'C2', difficulty: 'hard' })).toBe(2.95);
    expect(CALIBRATION_STATUS).toBe('provisional-uncalibrated');
  });

  test('metadata normalization preserves active state and supplies difficulty parameter', () => {
    const normalized = normalizeQuestionMetadata({ id: 'x', level: 'A2', difficulty: 'hard' });
    expect(normalized.active).toBe(true);
    expect(normalized.difficultyParameter).toBe(-0.85);
    expect(isActiveQuestion(normalized)).toBe(true);
    expect(isActiveQuestion({ active: false })).toBe(false);
  });

  test('validation catches duplicate IDs', () => {
    const bank = ALL_QUESTIONS.map((question) => ({ ...question }));
    bank[1].id = bank[0].id;
    const result = validateQuestionBank(bank);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('Duplicate question id'))).toBe(true);
  });

  test('validation catches near-duplicate content that differs only by an item-number suffix', () => {
    const bank = ALL_QUESTIONS.map((question) => ({ ...question }));
    bank[1] = { ...bank[0], id: 'DUP-001', question: `${bank[0].question} (item 2)` };
    const result = validateQuestionBank(bank);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('duplicates the content'))).toBe(true);
  });

  test('C2 bank contains 90 unique items and no repeated non-comparison stems', () => {
    expect(C2_QUESTIONS).toHaveLength(90);
    const signatures = new Set(C2_QUESTIONS.map((question) => (
      `${normalizeText(question.question)}|${question.options.map(normalizeText).join('|')}`
    )));
    expect(signatures.size).toBe(90);
    const nonComparisonStems = C2_QUESTIONS
      .filter((question) => question.type !== 'sentence-comparison')
      .map((question) => normalizeText(question.question));
    expect(new Set(nonComparisonStems).size).toBe(nonComparisonStems.length);
  });

  test('validation catches missing active status, missing difficulty parameter, and invalid answers', () => {
    const bank = ALL_QUESTIONS.map((question) => ({ ...question }));
    delete bank[0].active;
    delete bank[1].difficultyParameter;
    bank[2].correctIndex = 9;
    bank[3].options = ['one', 'two'];
    const result = validateQuestionBank(bank);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('active status'))).toBe(true);
    expect(result.errors.some((error) => error.includes('difficultyParameter'))).toBe(true);
    expect(result.errors.some((error) => error.includes('invalid correctIndex'))).toBe(true);
    expect(result.errors.some((error) => error.includes('exactly 4 options'))).toBe(true);
  });

  test('inactive questions are excluded from the active exam bank', () => {
    expect(QUESTION_BANK.A1.every(isActiveQuestion)).toBe(true);
    const bank = LEVELS.flatMap((level) => {
      const needed = QUESTION_COUNTS[level];
      const active = QUESTION_BANK[level].filter(isEligibleExamQuestion).slice(0, needed);
      return [
        ...active,
        {
          ...active[0],
          id: `inactive-${level}`,
          question: `Inactive placeholder question for ${level}?`,
          active: false,
        },
      ];
    });
    const exam = createExam({ version: 1, seed: 'active-filter', bank });
    expect(exam.questions).toHaveLength(TOTAL_QUESTIONS);
    expect(exam.questions.some((question) => question.id.startsWith('inactive-'))).toBe(false);
    expect(exam.questions.every((question) => question.active === true)).toBe(true);
  });

  test('validateExam rejects missing metadata and duplicate IDs', () => {
    const exam = createExam({ version: 1, seed: 'validate-exam' });
    expect(validateExam(exam).valid).toBe(true);

    const missingParameter = {
      ...exam,
      questions: exam.questions.map((question, index) => (
        index === 0 ? { ...question, difficultyParameter: undefined } : question
      )),
    };
    const missingResult = validateExam(missingParameter);
    expect(missingResult.valid).toBe(false);
    expect(missingResult.errors.some((error) => error.includes('difficultyParameter'))).toBe(true);

    const duplicate = {
      ...exam,
      questions: exam.questions.map((question, index) => (
        index === 1 ? { ...question, id: exam.questions[0].id } : question
      )),
    };
    expect(validateExam(duplicate).errors.some((error) => error.includes('Duplicate'))).toBe(true);
  });
});

describe('exam creation and lifecycle', () => {
  test('creates 50 questions with balanced stratified distribution across versions', () => {
    for (let version = 1; version <= 10; version += 1) {
      const exam = createExam({ version, seed: `v${version}:0`, now: new Date('2026-01-01T00:00:00Z') });
      expect(exam.questions).toHaveLength(TOTAL_QUESTIONS);
      for (const level of LEVELS) {
        expect(exam.questions.filter((question) => question.level === level)).toHaveLength(QUESTION_COUNTS[level]);
      }
      expect(new Set(exam.questions.map((question) => question.id)).size).toBe(TOTAL_QUESTIONS);
      expect(validateExam(exam).valid).toBe(true);
    }
  });

  test('is deterministic for the same seed and different across versions', () => {
    const now = new Date('2026-02-01T12:00:00Z');
    const first = createExam({ version: 1, seed: '1:deterministic', now });
    const second = createExam({ version: 1, seed: '1:deterministic', now });
    expect(second).toEqual(first);

    const otherVersion = createExam({ version: 2, seed: '2:deterministic', now });
    const firstIds = new Set(first.questions.map((question) => question.id));
    const overlap = otherVersion.questions.filter((question) => firstIds.has(question.id)).length;
    expect(overlap).toBeLessThan(TOTAL_QUESTIONS);
  });

  test('orders basic, medium, hard stages with stage-specific timing', () => {
    const exam = createExam({ version: 1, seed: 'stages' });
    const stageIndexes = exam.questions.map((question) => STAGES.indexOf(getStageForLevel(question.level)));
    for (let index = 1; index < stageIndexes.length; index += 1) {
      expect(stageIndexes[index]).toBeGreaterThanOrEqual(stageIndexes[index - 1]);
    }
    expect(exam.questions.filter((question) => question.stage === 'basic')).toHaveLength(
      QUESTION_COUNTS.A1 + QUESTION_COUNTS.A2,
    );
    expect(exam.questions.filter((question) => question.stage === 'medium')).toHaveLength(
      QUESTION_COUNTS.B1 + QUESTION_COUNTS.B2,
    );
    expect(exam.questions.filter((question) => question.stage === 'hard')).toHaveLength(
      QUESTION_COUNTS.C1 + QUESTION_COUNTS.C2,
    );
    for (const question of exam.questions) {
      expect(question.timeLimitMs).toBe(getQuestionTimeMs(question.level));
      expect(question.timeLimitMs).toBe(STAGE_INFO[getStageForLevel(question.level)].timeMs);
    }
  });

  test('supports an extended timer preference without changing selection', () => {
    const standard = createExam({ version: 1, seed: 'timer', now: new Date('2026-01-01T00:00:00Z') });
    const extended = createExam({
      version: 1,
      seed: 'timer',
      now: new Date('2026-01-01T00:00:00Z'),
      timerMode: 'extended',
    });
    expect(extended.questions.map((q) => q.id)).toEqual(standard.questions.map((q) => q.id));
    expect(extended.timerMode).toBe('extended');
    expect(extended.questions[0].timeLimitMs).toBe(STAGE_INFO.basic.timeMs * 2);
    const medium = extended.questions.find((q) => q.stage === 'medium');
    const hard = extended.questions.find((q) => q.stage === 'hard');
    expect(medium.timeLimitMs).toBe(STAGE_INFO.medium.timeMs * 2);
    expect(hard.timeLimitMs).toBe(STAGE_INFO.hard.timeMs * 2);
  });

  test('does not repeat question stems and respects excluded IDs', () => {
    for (let version = 1; version <= 10; version += 1) {
      for (let rotation = 0; rotation < 2; rotation += 1) {
        const exam = createExam({ version, seed: `${version}:${rotation}` });
        const stems = exam.questions.map((question) => normalizeText(question.question));
        expect(new Set(stems).size).toBe(TOTAL_QUESTIONS);
      }
    }
    const first = createExam({ version: 1, seed: 'v1:0' });
    const recentIds = first.questions.map((question) => question.id);
    const second = createExam({ version: 1, seed: 'v1:0', excludeIds: recentIds });
    expect(second.questions.some((question) => recentIds.includes(question.id))).toBe(false);
  });

  test('selected exams never repeat question content and validateExam rejects cloned content', () => {
    for (let version = 1; version <= 10; version += 1) {
      for (let rotation = 0; rotation < 3; rotation += 1) {
        const exam = createExam({ version, seed: `${version}:${rotation}` });
        const signatures = exam.questions.map((question) => (
          `${normalizeText(question.question)}|${question.options.map(normalizeText).join('|')}`
        ));
        expect(new Set(signatures).size).toBe(TOTAL_QUESTIONS);
        const c2 = exam.questions.filter((question) => question.level === 'C2');
        expect(new Set(c2.map((question) => normalizeText(question.question))).size).toBe(c2.length);
      }
    }

    const exam = createExam({ version: 1, seed: 'duplicate-content' });
    const cloned = {
      ...exam,
      questions: exam.questions.map((question, index) => (
        index === 1
          ? {
            ...question,
            question: `${exam.questions[0].question} (item 2)`,
            options: exam.questions[0].options,
          }
          : question
      )),
    };
    const result = validateExam(cloned);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('repeats the content'))).toBe(true);
  });

  test('rejects invalid versions and unknown timer modes', () => {
    expect(() => createExam({ version: 0 })).toThrow();
    expect(() => createExam({ version: 11 })).toThrow();
    expect(() => createExam({ version: 1, timerMode: 'turbo' })).toThrow();
  });

  test('answer, change answer, navigate, timeout and submit lifecycle', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    const exam = createExam({ version: 1, seed: 'lifecycle', now });
    let attempt = createAttempt(exam, now);
    expect(attempt.status).toBe('in-progress');
    expect(attempt.currentIndex).toBe(0);

    attempt = ensureDeadline(attempt, 0, now);
    expect(attempt.questions[0].deadline).toBe(now.getTime() + 20_000);
    attempt = ensureDeadline(attempt, 16, now);
    expect(attempt.questions[16].deadline).toBe(now.getTime() + 25_000);
    attempt = ensureDeadline(attempt, 34, now);
    expect(attempt.questions[34].deadline).toBe(now.getTime() + 30_000);

    attempt = answerQuestion(attempt, 0, exam.questions[0].correctIndex, now);
    expect(attempt.questions[0].answered).toBe(true);
    expect(attempt.questions[0].selectedIndex).toBe(exam.questions[0].correctIndex);

    const other = (exam.questions[0].correctIndex + 1) % 4;
    attempt = answerQuestion(attempt, 0, other, now);
    expect(attempt.questions[0].selectedIndex).toBe(other);
    expect(attempt.questions[0].answered).toBe(true);

    attempt = answerQuestion(attempt, 0, -1, now);
    expect(attempt.questions[0].selectedIndex).toBe(other);
    attempt = answerQuestion(attempt, 0, 99, now);
    expect(attempt.questions[0].selectedIndex).toBe(other);

    attempt = nextQuestion(attempt, now);
    expect(attempt.currentIndex).toBe(1);
    expect(attempt.questions[1].deadline).toBe(now.getTime() + 20_000);
    attempt = previousQuestion(attempt, now);
    expect(attempt.currentIndex).toBe(0);

    attempt = moveTo(attempt, TOTAL_QUESTIONS - 1, now);
    expect(attempt.status).toBe('in-progress');
    attempt = timeoutQuestion(attempt, now);
    expect(attempt.status).toBe('submitted');
    expect(attempt.result).not.toBeNull();
    expect(attempt.result.unanswered).toBe(TOTAL_QUESTIONS - 1);
  });

  test('submission is idempotent and ignores answers after submit', () => {
    const exam = createExam({ version: 1, seed: 'idempotent' });
    let attempt = createAttempt(exam);
    attempt = answerQuestion(attempt, 0, exam.questions[0].correctIndex);
    const first = submitAttempt(attempt, new Date('2026-01-01T12:00:00Z'));
    const second = submitAttempt(first, new Date('2026-01-01T12:05:00Z'));
    expect(second).toBe(first);
    expect(second.result).toBe(first.result);
    expect(second.submittedAt).toBe('2026-01-01T12:00:00.000Z');
    const third = answerQuestion(second, 1, exam.questions[1].correctIndex);
    expect(third).toBe(second);
  });
});

describe('question evaluator and score calculator', () => {
  const question = { options: ['a', 'b', 'c', 'd'], correctIndex: 2 };

  test('missing, invalid, and out-of-range answers stay unanswered', () => {
    for (const value of [null, undefined, -1, 4, 1.5, '2', NaN]) {
      expect(normalizeSelectedIndex(question, value)).toBeNull();
      const result = evaluateQuestion(question, { selectedIndex: value, answered: true });
      expect(result.answered).toBe(false);
      expect(result.isCorrect).toBeNull();
      expect(result.status).toBe('unanswered');
    }
    expect(evaluateQuestion(question, { selectedIndex: null, answered: false }).answered).toBe(false);
    expect(evaluateQuestion(question, { selectedIndex: 2, answered: false }).isCorrect).toBeNull();
    expect(evaluateQuestion({ options: [] }, { selectedIndex: 0, answered: true }).isCorrect).toBeNull();
    expect(evaluateQuestion(question, { selectedIndex: 2, answered: true }).isCorrect).toBe(true);
    expect(evaluateQuestion(question, { selectedIndex: 1, answered: true }).isCorrect).toBe(false);
  });

  test('overall accuracy is correct divided by answered, never total', () => {
    const perQuestion = [
      { isCorrect: true },
      { isCorrect: true },
      { isCorrect: false },
      { isCorrect: null },
      { isCorrect: null },
    ];
    const score = calculateOverallScore(perQuestion);
    expect(score.total).toBe(5);
    expect(score.answered).toBe(3);
    expect(score.correct).toBe(2);
    expect(score.incorrect).toBe(1);
    expect(score.unanswered).toBe(2);
    expect(score.accuracy).toBeCloseTo(2 / 3, 10);
    expect(score.percentage).toBe(66.67);
    expect(score.completionRate).toBeCloseTo(3 / 5, 10);
  });

  test('zero answered does not divide by zero', () => {
    const score = calculateOverallScore([{ isCorrect: null }, { isCorrect: null }]);
    expect(score.accuracy).toBe(0);
    expect(score.percentage).toBe(0);
    expect(score.unanswered).toBe(2);
  });

  test('level, category, and area ranking use answered accuracy', () => {
    const perQuestion = [
      { level: 'A1', category: 'grammar', type: 'articles', isCorrect: true, difficulty: 'easy', difficultyParameter: -2.55 },
      { level: 'A1', category: 'grammar', type: 'articles', isCorrect: null, difficulty: 'medium', difficultyParameter: -2.2 },
      { level: 'A2', category: 'vocabulary', type: 'vocabulary-selection', isCorrect: false, difficulty: 'hard', difficultyParameter: -0.85 },
      { level: 'A2', category: 'vocabulary', type: 'vocabulary-selection', isCorrect: null, difficulty: 'hard', difficultyParameter: -0.85 },
    ];
    const levels = buildLevelStats(perQuestion);
    const a1 = levels.find((entry) => entry.level === 'A1');
    const a2 = levels.find((entry) => entry.level === 'A2');
    expect(a1.accuracy).toBe(1);
    expect(a1.answered).toBe(1);
    expect(a1.unanswered).toBe(1);
    expect(a2.accuracy).toBe(0);
    expect(a2.answered).toBe(1);
    expect(a2.rawAccuracy).toBe(0);

    const categories = buildCategoryStats(perQuestion);
    const grammar = categories.find((entry) => entry.category === 'grammar');
    expect(grammar.accuracy).toBe(1);
    expect(grammar.meanDifficultyParameter).toBe(-2.375);

    const areas = rankAreas(levels, categories);
    expect(areas.strongestAreas[0].accuracy).toBe(1);
    expect(areas.weakestAreas[0].accuracy).toBe(0);
    expect(areas.strongestAreas.every((area) => area.answered > 0)).toBe(true);
  });
});

describe('CEFR estimation (70% mastery, 5-item minimum, prerequisites)', () => {
  test('all six levels mastered returns C2', () => {
    const cefr = estimateCefr(makeLevelStats());
    expect(cefr.level).toBe('C2');
    expect(cefr.masteryEstablished).toBe(true);
    expect(cefr.recommendedLevel).toBe('C2');
    expect(cefr.confidence).toBe('high');
    expect(cefr.notes).toEqual([]);
  });

  test('zero correct reports A1 floor without claiming mastery', () => {
    const stats = makeLevelStats(Object.fromEntries(LEVELS.map((level) => [level, { correct: 0 }])));
    const cefr = estimateCefr(stats);
    expect(cefr.level).toBe('A1');
    expect(cefr.masteryEstablished).toBe(false);
    expect(cefr.masteredThrough).toBeNull();
    expect(cefr.confidence).toBe('low');
    expect(cefr.notes.join(' ')).toContain('A1 mastery');
    expect(cefr.notes.join(' ')).toContain('provisional placement');
  });

  test('mixed profile stops at the first unmet level', () => {
    const cefr = estimateCefr(makeLevelStats({
      A1: { correct: 8 },
      A2: { correct: 8 },
      B1: { correct: 9 },
      B2: { total: 9, answered: 9, correct: 5 },
      C1: { correct: 8 },
      C2: { correct: 8 },
    }));
    expect(cefr.level).toBe('B1');
    expect(cefr.firstUnmetLevel).toBe('B2');
    expect(cefr.recommendedLevel).toBe('B2');
    expect(cefr.masteryEstablished).toBe(true);
    expect(cefr.reasoning.find((entry) => entry.level === 'B2').mastered).toBe(false);
  });

  test('strong-low / weak-high cannot jump prerequisites', () => {
    const cefr = estimateCefr(makeLevelStats({
      A1: { correct: 8 },
      A2: { correct: 8 },
      B1: { total: 9, answered: 9, correct: 3 },
      B2: { correct: 9 },
      C1: { correct: 8 },
      C2: { correct: 8 },
    }));
    expect(cefr.level).toBe('A2');
    expect(cefr.recommendedLevel).toBe('B1');
    expect(cefr.firstUnmetLevel).toBe('B1');
  });

  test('strong-high / weak-low falls back to a provisional A1 floor', () => {
    const cefr = estimateCefr(makeLevelStats({
      A1: { total: 8, answered: 8, correct: 4 },
      A2: { correct: 8 },
      B1: { correct: 9 },
      B2: { correct: 9 },
      C1: { correct: 8 },
      C2: { correct: 8 },
    }));
    expect(cefr.level).toBe('A1');
    expect(cefr.masteryEstablished).toBe(false);
    expect(cefr.firstUnmetLevel).toBe('A1');
    expect(cefr.recommendedLevel).toBe('A1');
    expect(cefr.confidence).toBe('low');
  });

  test('insufficient items at a level cannot award that level', () => {
    const cefr = estimateCefr(makeLevelStats({
      A1: { total: 8, answered: 8, correct: 8 },
      A2: { total: 8, answered: 4, correct: 4 },
      B1: { correct: 9 },
      B2: { correct: 9 },
      C1: { correct: 8 },
      C2: { correct: 8 },
    }));
    expect(cefr.level).toBe('A1');
    expect(cefr.firstUnmetLevel).toBe('A2');
    const a2 = cefr.reasoning.find((entry) => entry.level === 'A2');
    expect(a2.sufficientEvidence).toBe(false);
    expect(a2.mastered).toBe(false);
    expect(cefr.notes.join(' ')).toContain('at least 5 are required');
  });

  test('exactly 5 answered items is enough when accuracy reaches 70%', () => {
    const stats = makeLevelStats({
      A1: { total: 8, answered: 5, correct: 4 },
      A2: { total: 8, answered: 5, correct: 4 },
      B1: { total: 9, answered: 5, correct: 4 },
      B2: { total: 9, answered: 5, correct: 4 },
      C1: { total: 8, answered: 5, correct: 4 },
      C2: { total: 8, answered: 5, correct: 4 },
    });
    const evidence = evaluateLevelEvidence(stats);
    expect(evidence.every((entry) => entry.sufficientEvidence)).toBe(true);
    expect(evidence.every((entry) => entry.mastered)).toBe(true);
    const cefr = estimateCefr(stats);
    expect(cefr.level).toBe('C2');
  });

  test('below-threshold accuracy and exact boundary behave correctly', () => {
    const at70 = evaluateLevelEvidence(makeLevelStats({
      A1: { total: 10, answered: 10, correct: 7 },
      A2: { total: 10, answered: 10, correct: 6 },
    }));
    expect(at70.find((entry) => entry.level === 'A1').mastered).toBe(true);
    expect(at70.find((entry) => entry.level === 'A2').mastered).toBe(false);

    const below = evaluateLevelEvidence(makeLevelStats({
      A1: { total: 8, answered: 8, correct: 5 }, // 62.5%
    }));
    expect(below[0].mastered).toBe(false);
    expect(below[0].accuracy).toBe(0.625);
  });

  test('unanswered items are excluded from level accuracy and never counted correct', () => {
    const stats = makeLevelStats({
      A1: { total: 8, answered: 6, correct: 6 },
      A2: { total: 8, answered: 6, correct: 6 },
      B1: { total: 9, answered: 0, correct: 0 },
      B2: { total: 9, answered: 0, correct: 0 },
      C1: { total: 8, answered: 0, correct: 0 },
      C2: { total: 8, answered: 0, correct: 0 },
    });
    const evidence = evaluateLevelEvidence(stats);
    expect(evidence[0].accuracy).toBe(1);
    expect(evidence[0].mastered).toBe(true);
    const cefr = estimateCefr(stats);
    expect(cefr.level).toBe('A2');
    expect(cefr.firstUnmetLevel).toBe('B1');
    expect(cefr.reasoning.find((entry) => entry.level === 'B1').sufficientEvidence).toBe(false);
  });

  test('borderline placement is flagged near the threshold', () => {
    const cefr = estimateCefr(makeLevelStats({
      A1: { total: 8, answered: 8, correct: 6 }, // 75%
      A2: { total: 8, answered: 8, correct: 5 }, // 62.5% -> borderline
      B1: { correct: 9 },
      B2: { correct: 9 },
      C1: { correct: 8 },
      C2: { correct: 8 },
    }));
    expect(cefr.level).toBe('A1');
    expect(cefr.firstUnmetLevel).toBe('A2');
    expect(cefr.borderline).toBe(true);
    expect(cefr.notes.join(' ')).toContain('borderline');
  });

  test('confidence scales with answered count, coverage, and consistency', () => {
    const low = estimateCefr(makeLevelStats({
      A1: { total: 8, answered: 4, correct: 4 },
      A2: { total: 8, answered: 0 },
      B1: { total: 9, answered: 0 },
      B2: { total: 9, answered: 0 },
      C1: { total: 8, answered: 0 },
      C2: { total: 8, answered: 0 },
    }));
    expect(low.confidence).toBe('low');

    const moderate = estimateCefr(makeLevelStats({
      A1: { total: 8, answered: 8, correct: 8 },
      A2: { total: 8, answered: 8, correct: 8 },
      B1: { total: 9, answered: 9, correct: 9 },
      B2: { total: 9, answered: 4, correct: 4 },
      C1: { total: 8, answered: 0 },
      C2: { total: 8, answered: 0 },
    }));
    expect(moderate.level).toBe('B1');
    expect(moderate.confidence).toBe('moderate');
    expect(moderate.confidenceDetail.factors.levelsWithEvidence).toBe(3);
    expect(moderate.confidenceDetail.factors.consistency).toBeGreaterThan(0);
  });

  test('mastery threshold constants match the published rule', () => {
    expect(CEFR_MASTERY_THRESHOLD).toBe(0.7);
    expect(MIN_LEVEL_ITEMS).toBe(5);
  });
});

describe('IELTS guidance', () => {
  test('maps CEFR levels to explicit indicative ranges without fabricated precision', () => {
    expect(estimateIelts({ estimatedLevel: 'A1' }).available).toBe(false);
    expect(estimateIelts({ estimatedLevel: 'A2' }).available).toBe(false);
    expect(estimateIelts({ estimatedLevel: 'A1' }).band).toBeNull();
    expect(estimateIelts({ estimatedLevel: 'A2' }).range).toBeNull();

    const expected = {
      B1: { min: 4.0, max: 5.0, band: 4.5 },
      B2: { min: 5.5, max: 6.5, band: 6.0 },
      C1: { min: 7.0, max: 8.0, band: 7.5 },
      C2: { min: 8.5, max: 9.0, band: 9.0 },
    };
    for (const [level, values] of Object.entries(expected)) {
      const result = estimateIelts({
        estimatedLevel: level,
        levelAccuracy: makeLevelStats(),
        answered: 50,
        total: 50,
        consistency: 1,
      });
      expect(result.available).toBe(true);
      expect(result.range).toEqual({ min: values.min, max: values.max });
      expect(result.band).toBe(values.band);
      expect(result.midpoint).toBeCloseTo((values.min + values.max) / 2, 5);
      expect(result.uncertainty).toBeCloseTo((values.max - values.min) / 2, 5);
      expect(result.display).toContain(values.min.toFixed(1));
      expect(result.display).toContain(values.max.toFixed(1));
      expect(result.display).toContain(values.band.toFixed(1));
    }
    expect(IELTS_CEFR_RANGES).toEqual({
      B1: { min: 4.0, max: 5.0 },
      B2: { min: 5.5, max: 6.5 },
      C1: { min: 7.0, max: 8.0 },
      C2: { min: 8.5, max: 9.0 },
    });
  });

  test('half-band rounding respects boundaries', () => {
    expect(roundToNearestHalf(4.25)).toBe(4.5);
    expect(roundToNearestHalf(4.24)).toBe(4.0);
    expect(roundToNearestHalf(5.74)).toBe(5.5);
    expect(roundToNearestHalf(5.75)).toBe(6.0);
    expect(roundToNearestHalf(8.75)).toBe(9.0);
    expect(roundToNearestHalf(9)).toBe(9.0);
    expect(roundToNearestHalf('nope')).toBeNull();
  });

  test('all four IELTS skills are reported as Not assessed', () => {
    const result = estimateIelts({ estimatedLevel: 'B2', answered: 50, total: 50 });
    expect(result.skills).toHaveLength(4);
    expect(result.skills.map((skill) => skill.skill)).toEqual(['Listening', 'Reading', 'Writing', 'Speaking']);
    expect(result.skills.every((skill) => skill.status === 'Not assessed')).toBe(true);
    expect(IELTS_SKILLS.every((skill) => skill.status === 'Not assessed')).toBe(true);
    expect(result.limitations.length).toBeGreaterThanOrEqual(3);
    expect(result.disclaimer).toContain('not an official IELTS score');
  });

  test('confidence is bounded and can never be high without skill evidence', () => {
    const strongest = estimateIelts({
      estimatedLevel: 'C2',
      levelAccuracy: makeLevelStats(),
      answered: 50,
      total: 50,
      consistency: 1,
    });
    expect(strongest.confidence.factors.skillEvidence).toBe(0);
    expect(strongest.confidence.score).toBeLessThanOrEqual(80);
    expect(strongest.confidence.label).not.toBe('high');
    expect(strongest.confidence.label).toBe('moderate');

    const insufficient = estimateIelts({
      estimatedLevel: 'B1',
      levelAccuracy: makeLevelStats(Object.fromEntries(LEVELS.map((level) => [level, { answered: 0, correct: 0 }]))),
      answered: 0,
      total: 50,
      consistency: 0,
    });
    expect(insufficient.confidence.score).toBe(0);
    expect(insufficient.confidence.label).toBe('insufficient');
    expect(insufficient.confidence.factors.answerCoverage).toBe(0);
  });
});

describe('psychometric supplementary evidence', () => {
  test('is deterministic, bounded, and excludes unanswered items', () => {
    const perQuestion = [
      { isCorrect: true, difficultyParameter: -1 },
      { isCorrect: true, difficultyParameter: 0 },
      { isCorrect: null, difficultyParameter: 2 },
    ];
    const first = estimateProvisionalAbility(perQuestion);
    const second = estimateProvisionalAbility(perQuestion);
    expect(first).toEqual(second);
    expect(first.available).toBe(true);
    expect(first.calibrated).toBe(false);
    expect(first.answeredCount).toBe(2);
    expect(first.abilityLogits).toBeGreaterThanOrEqual(-4);
    expect(first.abilityLogits).toBeLessThanOrEqual(4);
    expect(first.standardError).toBeGreaterThan(0);

    const empty = estimateProvisionalAbility([{ isCorrect: null }]);
    expect(empty.available).toBe(false);
    expect(empty.abilityLogits).toBeNull();
  });

  test('higher performance produces a higher provisional ability estimate', () => {
    const hardItems = Array.from({ length: 10 }, () => ({ isCorrect: true, difficultyParameter: 1.5 }));
    const easyItems = Array.from({ length: 10 }, () => ({ isCorrect: false, difficultyParameter: -1.5 }));
    const strong = estimateProvisionalAbility(hardItems);
    const weak = estimateProvisionalAbility(easyItems);
    expect(strong.abilityLogits).toBeGreaterThan(weak.abilityLogits);
  });
});

describe('full scoring integration', () => {
  test('all-correct attempt is deterministic and produces full mastery evidence', () => {
    const exam = createExam({ version: 1, seed: 'all-correct', now: new Date('2026-01-01T00:00:00Z') });
    const attempt = makeAttemptWithAnswers(exam, () => 'correct');
    const first = submitAttempt(attempt, new Date('2026-01-01T00:05:00Z')).result;
    const second = submitAttempt(attempt, new Date('2026-01-01T00:05:00Z')).result;
    expect(first).toEqual(second);

    expect(first.correct).toBe(50);
    expect(first.incorrect).toBe(0);
    expect(first.unanswered).toBe(0);
    expect(first.answered).toBe(50);
    expect(first.overallAccuracy).toBe(1);
    expect(first.percentage).toBe(100);
    expect(first.estimatedLevel).toBe('C2');
    expect(first.cefrMasteryEstablished).toBe(true);
    expect(first.cefrConfidence).toBe('high');
    expect(first.ielts.available).toBe(true);
    expect(first.ielts.range).toEqual({ min: 8.5, max: 9.0 });
    expect(first.ielts.band).toBe(9.0);
    expect(first.psychometric.available).toBe(true);
    expect(first.psychometric.calibrated).toBe(false);
    expect(first.levelAccuracy).toHaveLength(6);
    expect(first.categoryAccuracy).toHaveLength(4);
    expect(first.recommendations.length).toBeGreaterThan(0);
    expect(first.display.cefrLabel).toContain('C2');
    expect(first.display.countsLabel).toContain('50 correct');
    expect(first.display.disclaimer).toContain('not an official IELTS score');
  });

  test('all-wrong attempt has zero accuracy but full completion', () => {
    const exam = createExam({ version: 1, seed: 'all-wrong' });
    const result = submitWithAnswers(exam, () => 'wrong');
    expect(result.correct).toBe(0);
    expect(result.incorrect).toBe(50);
    expect(result.unanswered).toBe(0);
    expect(result.overallAccuracy).toBe(0);
    expect(result.percentage).toBe(0);
    expect(result.completionRate).toBe(1);
    expect(result.estimatedLevel).toBe('A1');
    expect(result.cefrMasteryEstablished).toBe(false);
    expect(result.ielts.available).toBe(false);
    expect(result.ielts.band).toBeNull();
    expect(result.recommendations.length).toBeGreaterThan(0);
  });

  test('half-correct attempt scores 50%', () => {
    const exam = createExam({ version: 1, seed: 'half' });
    const result = submitWithAnswers(exam, (question, index) => (index % 2 === 0 ? 'correct' : 'wrong'));
    expect(result.correct).toBe(25);
    expect(result.incorrect).toBe(25);
    expect(result.overallAccuracy).toBe(0.5);
    expect(result.percentage).toBe(50);
  });

  test('unanswered attempts are excluded from accuracy, not counted incorrect', () => {
    const exam = createExam({ version: 1, seed: 'unanswered' });
    const result = submitWithAnswers(exam, (question, index) => (index < 20 ? 'correct' : 'unanswered'));
    expect(result.answered).toBe(20);
    expect(result.correct).toBe(20);
    expect(result.incorrect).toBe(0);
    expect(result.unanswered).toBe(30);
    expect(result.overallAccuracy).toBe(1);
    expect(result.percentage).toBe(100);
    expect(result.completionRate).toBe(0.4);
    expect(result.estimatedLevel).toBe('A2');
    expect(result.cefrRecommendedLevel).toBe('B1');
    expect(result.cefrConfidence).toBe('low');
    // A2 receives no IELTS band; the explicit CEFR estimate carries the evidence.
    expect(result.ielts.available).toBe(false);
    expect(result.ielts.band).toBeNull();
    expect(result.ielts.confidence.label).toBe('moderate');
  });

  test('zero-answered attempt is safe', () => {
    const exam = createExam({ version: 1, seed: 'blank' });
    const attempt = submitAttempt(createAttempt(exam), new Date('2026-01-01T00:00:00Z'));
    const result = attempt.result;
    expect(result.answered).toBe(0);
    expect(result.correct).toBe(0);
    expect(result.incorrect).toBe(0);
    expect(result.unanswered).toBe(50);
    expect(result.overallAccuracy).toBe(0);
    expect(result.completionRate).toBe(0);
    expect(result.estimatedLevel).toBe('A1');
    expect(result.cefrMasteryEstablished).toBe(false);
    expect(result.ielts.available).toBe(false);
    expect(result.psychometric.available).toBe(false);
  });

  test('scoreAttempt does not mutate the attempt and exposes all required result sections', () => {
    const exam = createExam({ version: 1, seed: 'sections' });
    const attempt = makeAttemptWithAnswers(exam, (question, index) => (index % 3 === 0 ? 'correct' : 'wrong'));
    const snapshot = JSON.stringify(attempt);
    const result = scoreAttempt(attempt, new Date('2026-01-01T01:00:00Z'));
    expect(JSON.stringify(attempt)).toBe(snapshot);
    expect(result.answered).toBe(50);
    expect(result.strongestAreas.length).toBeGreaterThan(0);
    expect(result.weakestAreas.length).toBeGreaterThan(0);
    expect(result.cefrNotes.length).toBeGreaterThanOrEqual(0);
    expect(result.cefrConfidenceDetail.factors).toHaveProperty('levelsWithEvidence');
    expect(result.ielts.limitations.length).toBeGreaterThan(0);
    expect(result.ielts.skills.every((skill) => skill.status === 'Not assessed')).toBe(true);
    expect(result.perQuestion).toHaveLength(50);
    expect(result.perQuestion[0]).toHaveProperty('difficultyParameter');
  });
});

describe('recommendations and formatting', () => {
  test('recommendations are data-driven from weak levels and categories', () => {
    const levelAccuracy = makeLevelStats({
      A1: { total: 8, answered: 8, correct: 3 },
      A2: { total: 8, answered: 8, correct: 8 },
      B1: { total: 9, answered: 9, correct: 9 },
      B2: { total: 9, answered: 9, correct: 9 },
      C1: { total: 8, answered: 8, correct: 8 },
      C2: { total: 8, answered: 8, correct: 8 },
    });
    const categoryAccuracy = CATEGORIES.map((category) => ({
      category,
      label: category,
      total: 10,
      answered: 10,
      correct: category === 'vocabulary' ? 3 : 9,
      incorrect: category === 'vocabulary' ? 7 : 1,
      unanswered: 0,
      accuracy: category === 'vocabulary' ? 0.3 : 0.9,
    }));
    const recommendations = buildRecommendations({
      estimatedLevel: 'A1',
      recommendedLevel: 'A1',
      masteryEstablished: false,
      levelAccuracy,
      categoryAccuracy,
      overallAccuracy: 0.75,
    });
    expect(recommendations.length).toBeGreaterThan(0);
    expect(recommendations.some((item) => item.scope === 'level' && item.level === 'A1')).toBe(true);
    expect(recommendations.some((item) => item.scope === 'category' && item.category === 'vocabulary')).toBe(true);
    expect(recommendations.every((item) => Array.isArray(item.focusAreas) && item.focusAreas.length > 0)).toBe(true);
    expect(recommendations[0].priority).toBe('high');
  });

  test('strong results still receive a maintenance or stretch recommendation', () => {
    const recommendations = buildRecommendations({
      estimatedLevel: 'C2',
      recommendedLevel: 'C2',
      masteryEstablished: true,
      levelAccuracy: makeLevelStats(),
      categoryAccuracy: CATEGORIES.map((category) => ({
        category,
        label: category,
        total: 10,
        answered: 10,
        correct: 10,
        incorrect: 0,
        unanswered: 0,
        accuracy: 1,
      })),
      overallAccuracy: 1,
    });
    expect(recommendations).toHaveLength(1);
    expect(recommendations[0].priority).toBe('low');
  });

  test('getWeaknessSummary reports weak grammar and vocabulary only', () => {
    const categoryAccuracy = CATEGORIES.map((category) => ({
      category,
      label: category,
      total: 10,
      answered: 10,
      correct: category === 'grammar' || category === 'vocabulary' ? 3 : 9,
      accuracy: category === 'grammar' || category === 'vocabulary' ? 0.3 : 0.9,
    }));
    const summary = getWeaknessSummary([], categoryAccuracy);
    expect(summary.grammar).not.toBeNull();
    expect(summary.vocabulary).not.toBeNull();
    expect(summary.grammarLabel).toBe('Grammar');
  });

  test('formatters handle available, unavailable, and missing values', () => {
    expect(formatPercent(0.625, 1)).toBe('62.5%');
    expect(formatPercent(NaN)).toBe('—');
    expect(formatIeltsEstimate({ available: false })).toBe('Not estimated');
    expect(formatIeltsEstimate({ available: true, range: { min: 5.5, max: 6.5 }, band: 6 })).toBe('5.5–6.5 (midpoint 6.0)');
    const empty = formatResultSummary(null);
    expect(empty.cefrLabel).toBe('Not available');
    expect(empty.ieltsLabel).toBe('Not estimated');
  });
});
