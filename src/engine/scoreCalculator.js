import { CATEGORIES, CATEGORY_INFO, LEVELS, LEVEL_INFO } from './constants.js';
import { getDifficultyWeight } from './itemDifficulty.js';

/**
 * Overall accuracy is correct / answered (C / N). Unanswered items are never
 * treated as correct and never receive negative marking; completion rate is
 * reported separately so missing answers remain visible.
 */
export function calculateOverallScore(perQuestion) {
  const total = perQuestion.length;
  const correct = perQuestion.filter((item) => item.isCorrect === true).length;
  const incorrect = perQuestion.filter((item) => item.isCorrect === false).length;
  const unanswered = total - correct - incorrect;
  const answered = correct + incorrect;
  const accuracy = answered === 0 ? 0 : correct / answered;
  const completionRate = total === 0 ? 0 : answered / total;

  return {
    total,
    answered,
    correct,
    incorrect,
    unanswered,
    accuracy,
    percentage: Number((accuracy * 100).toFixed(2)),
    completionRate,
  };
}

function summarizeGroup(items, base) {
  const total = items.length;
  const correct = items.filter((item) => item.isCorrect === true).length;
  const incorrect = items.filter((item) => item.isCorrect === false).length;
  const unanswered = total - correct - incorrect;
  const answered = correct + incorrect;
  const accuracy = answered === 0 ? 0 : correct / answered;
  const weightedTotal = items.reduce((sum, item) => sum + getDifficultyWeight(item), 0);
  const weightedCorrect = items.reduce(
    (sum, item) => sum + (item.isCorrect === true ? getDifficultyWeight(item) : 0),
    0,
  );
  const difficultyValues = items
    .map((item) => Number(item.difficultyParameter))
    .filter((value) => Number.isFinite(value));

  return {
    ...base,
    total,
    answered,
    correct,
    incorrect,
    unanswered,
    accuracy,
    answeredAccuracy: accuracy,
    rawAccuracy: total === 0 ? 0 : correct / total,
    weightedAccuracy: weightedTotal === 0 ? 0 : weightedCorrect / weightedTotal,
    meanDifficultyParameter: difficultyValues.length === 0
      ? null
      : Number((difficultyValues.reduce((sum, value) => sum + value, 0) / difficultyValues.length).toFixed(3)),
    coverage: total === 0 ? 0 : answered / total,
  };
}

export function buildLevelStats(perQuestion) {
  return LEVELS.map((level) => summarizeGroup(
    perQuestion.filter((item) => item.level === level),
    { level, label: LEVEL_INFO[level].name },
  ));
}

export function buildCategoryStats(perQuestion) {
  const categories = [...CATEGORIES];
  for (const item of perQuestion) {
    if (item.category && !categories.includes(item.category) && CATEGORY_INFO[item.category]) {
      categories.push(item.category);
    }
  }

  return categories.map((category) => summarizeGroup(
    perQuestion.filter((item) => item.category === category),
    { category, label: CATEGORY_INFO[category]?.label ?? category },
  ));
}

export function buildTypeStats(perQuestion) {
  const groups = new Map();
  for (const item of perQuestion) {
    if (!groups.has(item.type)) groups.set(item.type, []);
    groups.get(item.type).push(item);
  }

  return Array.from(groups.entries()).map(([type, items]) => {
    const summary = summarizeGroup(items, { type });
    return {
      type,
      total: summary.total,
      answered: summary.answered,
      correct: summary.correct,
      incorrect: summary.incorrect,
      unanswered: summary.unanswered,
      accuracy: summary.accuracy,
    };
  });
}

export function rankAreas(levelStats, categoryStats) {
  const areas = [
    ...levelStats.map((entry) => ({
      scope: 'level',
      level: entry.level,
      category: null,
      label: entry.level,
      accuracy: entry.accuracy,
      total: entry.total,
      answered: entry.answered,
      correct: entry.correct,
    })),
    ...categoryStats
      .filter((entry) => entry.total > 0)
      .map((entry) => ({
        scope: 'category',
        level: null,
        category: entry.category,
        label: entry.label,
        accuracy: entry.accuracy,
        total: entry.total,
        answered: entry.answered,
        correct: entry.correct,
      })),
  ].filter((entry) => entry.answered > 0);

  const strongest = [...areas]
    .sort((a, b) => b.accuracy - a.accuracy || b.answered - a.answered || a.label.localeCompare(b.label))
    .slice(0, 2);
  const weakest = [...areas]
    .sort((a, b) => a.accuracy - b.accuracy || b.answered - a.answered || a.label.localeCompare(b.label))
    .slice(0, 2);

  return { strongestAreas: strongest, weakestAreas: weakest };
}
