export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const LEVEL_INFO = {
  A1: {
    label: 'A1',
    name: 'Beginner',
    descriptor: 'Basic expressions, simple sentences, and everyday vocabulary.',
    color: '#0369a1',
  },
  A2: {
    label: 'A2',
    name: 'Elementary',
    descriptor: 'Basic communication in familiar situations.',
    color: '#0f766e',
  },
  B1: {
    label: 'B1',
    name: 'Intermediate',
    descriptor: 'Independent communication about familiar subjects and everyday experiences.',
    color: '#a64b08',
  },
  B2: {
    label: 'B2',
    name: 'Upper Intermediate',
    descriptor: 'Ability to understand complex texts and communicate fluently in many situations.',
    color: '#b23a0b',
  },
  C1: {
    label: 'C1',
    name: 'Advanced',
    descriptor: 'Advanced language comprehension and flexible, effective communication.',
    color: '#6d28d9',
  },
  C2: {
    label: 'C2',
    name: 'Proficient',
    descriptor: 'Very high proficiency with precise understanding and expression.',
    color: '#b91c1c',
  },
};

export const QUESTION_COUNTS = {
  A1: 8,
  A2: 8,
  B1: 9,
  B2: 9,
  C1: 8,
  C2: 8,
};

export const TOTAL_QUESTIONS = 50;

// The exam ramps from basic to hard. Each stage gets its own per-question limit.
export const STAGES = ['basic', 'medium', 'hard'];

export const STAGE_INFO = {
  basic: {
    label: 'Basic',
    levels: ['A1', 'A2'],
    seconds: 20,
    timeMs: 20_000,
  },
  medium: {
    label: 'Medium',
    levels: ['B1', 'B2'],
    seconds: 25,
    timeMs: 25_000,
  },
  hard: {
    label: 'Hard',
    levels: ['C1', 'C2'],
    seconds: 30,
    timeMs: 30_000,
  },
};

export const LEVEL_STAGE = Object.fromEntries(
  STAGES.flatMap((stage) => STAGE_INFO[stage].levels.map((level) => [level, stage])),
);

export function getStageForLevel(level) {
  return LEVEL_STAGE[level] ?? 'basic';
}

export const TIMER_MODES = ['standard', 'extended'];
export const TIMER_MODE_INFO = {
  standard: {
    id: 'standard',
    label: 'Standard',
    description: 'Per-question limits of 20s basic, 25s medium, and 30s hard.',
    multiplier: 1,
  },
  extended: {
    id: 'extended',
    label: 'Extended',
    description: 'Double time per question: 40s basic, 50s medium, and 60s hard.',
    multiplier: 2,
  },
};

export function getTimerMultiplier(timerMode = 'standard') {
  return TIMER_MODE_INFO[timerMode]?.multiplier ?? 1;
}

export function getQuestionTimeMs(level, timerMode = 'standard') {
  return STAGE_INFO[getStageForLevel(level)].timeMs * getTimerMultiplier(timerMode);
}

export function getQuestionTimeSeconds(level, timerMode = 'standard') {
  return STAGE_INFO[getStageForLevel(level)].seconds * getTimerMultiplier(timerMode);
}

export const QUESTION_TIME_MS = STAGE_INFO.basic.timeMs;
export const QUESTION_TIME_SECONDS = STAGE_INFO.basic.seconds;
export const QUESTION_TIME_SCHEDULE_LABEL = STAGES
  .map((stage) => `${STAGE_INFO[stage].seconds}s ${STAGE_INFO[stage].label.toLowerCase()}`)
  .join(' · ');
export const QUESTION_TIME_RANGE_LABEL = '20–30 seconds';
export const MAX_EXAM_SECONDS = LEVELS.reduce(
  (sum, level) => sum + QUESTION_COUNTS[level] * getQuestionTimeSeconds(level),
  0,
);
export const ESTIMATED_EXAM_MINUTES = Math.round(MAX_EXAM_SECONDS / 60);

export const CATEGORIES = [
  'grammar',
  'vocabulary',
  'sentence-structure',
  'comprehension',
];

export const CATEGORY_INFO = {
  grammar: { label: 'Grammar', description: 'Accuracy of grammar, tense, form, and usage.' },
  vocabulary: { label: 'Vocabulary', description: 'Word meaning, collocation, and word choice.' },
  // Kept for rendering results saved before passage-based items were removed.
  reading: { label: 'Reading', description: 'Understanding short written texts and instructions.' },
  'sentence-structure': { label: 'Sentence structure', description: 'Word order, clause structure, and clarity.' },
  comprehension: { label: 'Comprehension', description: 'Interpreting meaning in context.' },
};

export const QUESTION_TYPES = [
  'grammar-correction',
  'vocabulary-selection',
  'fill-in-the-blank',
  'sentence-completion',
  'tense-identification',
  'contextual-understanding',
  'prepositions',
  'articles',
  'modal-verbs',
  'conditionals',
  'passive-voice',
  'reported-speech',
  'sentence-comparison',
  'advanced-structures',
];

export const TYPE_INFO = {
  'grammar-correction': { label: 'Grammar correction' },
  'vocabulary-selection': { label: 'Vocabulary selection' },
  'fill-in-the-blank': { label: 'Fill in the blank' },
  'sentence-completion': { label: 'Sentence completion' },
  'tense-identification': { label: 'Tense identification' },
  'contextual-understanding': { label: 'Contextual understanding' },
  prepositions: { label: 'Prepositions' },
  articles: { label: 'Articles' },
  'modal-verbs': { label: 'Modal verbs' },
  conditionals: { label: 'Conditionals' },
  'passive-voice': { label: 'Passive voice' },
  'reported-speech': { label: 'Reported speech' },
  'sentence-comparison': { label: 'Sentence comparison' },
  // Kept for rendering results saved before passage-based items were removed.
  'reading-comprehension': { label: 'Reading comprehension' },
  'advanced-structures': { label: 'Advanced structures' },
};

export const DIFFICULTIES = ['easy', 'medium', 'hard'];

export const COMPARISON_FOCUSES = [
  'Tenses',
  'Modal verbs',
  'Conditionals',
  'Passive voice',
  'Articles',
  'Prepositions',
  'Subject-verb agreement',
  'Reported speech',
];

export const VERSION_COUNT = 10;

export const CEFR_ORDER = LEVELS;

// Provisional mastery rule: 70% answered accuracy with at least 5 answered items
// per level, and all lower levels mastered as prerequisites.
export const CEFR_MASTERY_THRESHOLD = 0.7;
export const MIN_LEVEL_ITEMS = 5;

// Backwards-compatible export for any consumer inspecting per-level thresholds.
export const LEVEL_THRESHOLD = Object.fromEntries(LEVELS.map((level) => [level, CEFR_MASTERY_THRESHOLD]));

// Kept only as a legacy export name; placement no longer uses a single overall cut-off.
export const MIN_OVERALL_ACCURACY = CEFR_MASTERY_THRESHOLD;

export const IELTS_RANGES = {
  B1: { min: 4.0, max: 5.0 },
  B2: { min: 5.5, max: 6.5 },
  C1: { min: 7.0, max: 8.0 },
  C2: { min: 8.5, max: 9.0 },
};