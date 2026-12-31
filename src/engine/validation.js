import {
  CATEGORIES,
  COMPARISON_FOCUSES,
  DIFFICULTIES,
  LEVELS,
  QUESTION_COUNTS,
  QUESTION_TYPES,
  TOTAL_QUESTIONS,
} from './constants.js';

const MIN_TOTAL = 500;
const MIN_PER_LEVEL = 80;

function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/\(\s*item\s+\d+\s*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function hasMultipleSentences(text) {
  const breaks = String(text ?? '').match(/[.!?]+["'”’)\]]*(?=\s+[A-Z0-9"'“])/g);
  return Boolean(breaks && breaks.length > 0);
}

export function validateQuestionBank(bank) {
  const errors = [];
  const warnings = [];
  const seenIds = new Set();
  const seenContent = new Map();

  if (!Array.isArray(bank)) {
    return { valid: false, errors: ['Question bank is not an array.'], stats: null };
  }

  if (bank.length < MIN_TOTAL) {
    errors.push(`Question bank has ${bank.length} questions; at least ${MIN_TOTAL} are required.`);
  }

  const perLevel = Object.fromEntries(LEVELS.map((level) => [level, 0]));
  const activePerLevel = Object.fromEntries(LEVELS.map((level) => [level, 0]));
  const perType = Object.fromEntries(QUESTION_TYPES.map((type) => [type, 0]));
  const perCategory = Object.fromEntries(CATEGORIES.map((category) => [category, 0]));
  const comparisonFocuses = new Set();
  const comparisonPerLevel = Object.fromEntries(LEVELS.map((level) => [level, 0]));

  bank.forEach((question, index) => {
    const position = `Question #${index + 1}`;
    if (!question || typeof question !== 'object') {
      errors.push(`${position} is not an object.`);
      return;
    }

    const {
      id, level, category, type, difficulty, difficultyParameter, active,
      question: text, options, correctIndex, explanation, comparison,
    } = question;

    if (typeof id !== 'string' || id.trim().length === 0) {
      errors.push(`${position} has an invalid id.`);
    } else if (seenIds.has(id)) {
      errors.push(`Duplicate question id: ${id}.`);
    } else {
      seenIds.add(id);
    }

    if (!LEVELS.includes(level)) errors.push(`${position} (${id}) has an invalid level: ${level}.`);
    else {
      perLevel[level] += 1;
      if (active === true) activePerLevel[level] += 1;
    }

    if (typeof active !== 'boolean') {
      errors.push(`${position} (${id}) is missing a boolean active status.`);
    }

    if (!Number.isFinite(difficultyParameter)) {
      errors.push(`${position} (${id}) is missing a numeric difficultyParameter.`);
    } else if (difficultyParameter < -4 || difficultyParameter > 4) {
      errors.push(`${position} (${id}) has a difficultyParameter outside the provisional [-4, 4] logit range.`);
    }

    if (!CATEGORIES.includes(category)) errors.push(`${position} (${id}) has an invalid category: ${category}.`);
    else perCategory[category] += 1;

    if (!QUESTION_TYPES.includes(type)) errors.push(`${position} (${id}) has an invalid type: ${type}.`);
    else perType[type] += 1;

    if (!DIFFICULTIES.includes(difficulty)) errors.push(`${position} (${id}) has an invalid difficulty: ${difficulty}.`);

    if (typeof text !== 'string' || text.trim().length < 5) {
      errors.push(`${position} (${id}) has an empty or too-short question.`);
    } else if (hasMultipleSentences(text.trim())) {
      errors.push(`${position} (${id}) has a multi-sentence prompt; questions must be a single sentence.`);
    }

    if ('passage' in question) {
      errors.push(`${position} (${id}) contains a passage; paragraph-based questions are not allowed.`);
    }

    if (!Array.isArray(options) || options.length !== 4) {
      errors.push(`${position} (${id}) must have exactly 4 options.`);
    } else {
      const normalized = options.map((option) => typeof option === 'string' ? option.trim() : option);
      if (normalized.some((option) => typeof option !== 'string' || option.trim().length === 0)) {
        errors.push(`${position} (${id}) contains an empty option.`);
      }
      if (new Set(normalized).size !== 4) {
        errors.push(`${position} (${id}) has duplicate options.`);
      }
    }

    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      errors.push(`${position} (${id}) has an invalid correctIndex.`);
    }

    if (typeof explanation !== 'string' || explanation.trim().length < 20) {
      errors.push(`${position} (${id}) is missing a useful explanation.`);
    }

    if (typeof text === 'string' && Array.isArray(options)) {
      const signature = `${normalizeText(text)}|${options.map(normalizeText).join('|')}`;
      if (seenContent.has(signature)) {
        errors.push(`${position} (${id}) duplicates the content of ${seenContent.get(signature)}.`);
      } else {
        seenContent.set(signature, id);
      }
    }

    if (type === 'sentence-comparison') {
      comparisonPerLevel[level] += 1;
      if (!comparison || typeof comparison !== 'object') {
        errors.push(`${position} (${id}) is a comparison item without comparison data.`);
      } else {
        const { sentenceA, sentenceB, changedA, changedB, focus } = comparison;
        if (typeof sentenceA !== 'string' || typeof sentenceB !== 'string') {
          errors.push(`${position} (${id}) has invalid comparison sentences.`);
        }
        if (typeof changedA !== 'string' || !sentenceA?.includes(changedA)) {
          errors.push(`${position} (${id}) changedA is not a verbatim substring of sentenceA.`);
        }
        if (typeof changedB !== 'string' || !sentenceB?.includes(changedB)) {
          errors.push(`${position} (${id}) changedB is not a verbatim substring of sentenceB.`);
        }
        if (!COMPARISON_FOCUSES.includes(focus)) {
          errors.push(`${position} (${id}) has an invalid comparison focus: ${focus}.`);
        } else {
          comparisonFocuses.add(focus);
        }
      }
    }
  });

  for (const level of LEVELS) {
    if (perLevel[level] < MIN_PER_LEVEL) {
      errors.push(`Level ${level} has ${perLevel[level]} questions; at least ${MIN_PER_LEVEL} are required.`);
    }
    if (activePerLevel[level] < 10) {
      errors.push(`Level ${level} has only ${activePerLevel[level]} active questions; at least 10 are required.`);
    }
    if (comparisonPerLevel[level] < 4) {
      warnings.push(`Level ${level} has only ${comparisonPerLevel[level]} sentence-comparison items (target: at least 4).`);
    }
  }

  for (const type of QUESTION_TYPES) {
    if (perType[type] === 0) errors.push(`Question type not represented in the bank: ${type}.`);
  }

  for (const focus of COMPARISON_FOCUSES) {
    if (!comparisonFocuses.has(focus)) errors.push(`Comparison focus not represented: ${focus}.`);
  }

  const stats = {
    total: bank.length,
    perLevel,
    activePerLevel,
    perCategory,
    perType,
    comparisonFocuses: Array.from(comparisonFocuses).sort(),
    comparisonPerLevel,
  };

  return { valid: errors.length === 0, errors, warnings, stats };
}
