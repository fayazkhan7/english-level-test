import { CEFR_MASTERY_THRESHOLD, LEVELS, MIN_LEVEL_ITEMS } from './constants.js';

function meetsMastery(entry) {
  const answered = Number(entry.answered ?? 0);
  const correct = Number(entry.correct ?? 0);
  // Integer-safe comparison for correct / answered >= 0.70.
  return answered >= MIN_LEVEL_ITEMS && correct * 10 >= answered * Math.round(CEFR_MASTERY_THRESHOLD * 10);
}

export function evaluateLevelEvidence(levelStats) {
  const byLevel = new Map((Array.isArray(levelStats) ? levelStats : []).map((entry) => [entry.level, entry]));
  return LEVELS.map((level) => {
    const entry = byLevel.get(level) ?? {};
    const total = Number(entry.total ?? 0);
    const answered = Number(entry.answered ?? 0);
    const correct = Number(entry.correct ?? 0);
    const accuracy = answered === 0 ? 0 : correct / answered;
    const sufficientEvidence = answered >= MIN_LEVEL_ITEMS;
    const mastered = meetsMastery({ answered, correct });
    const borderline = sufficientEvidence
      && !mastered
      && accuracy >= CEFR_MASTERY_THRESHOLD - 0.1;
    return {
      level,
      total,
      answered,
      correct,
      accuracy: Number(accuracy.toFixed(4)),
      threshold: CEFR_MASTERY_THRESHOLD,
      sufficientEvidence,
      mastered,
      borderline,
      weightedAccuracy: typeof entry.weightedAccuracy === 'number' ? entry.weightedAccuracy : null,
      meanDifficultyParameter: entry.meanDifficultyParameter ?? null,
    };
  });
}

/**
 * Difficulty-aware provisional CEFR placement:
 *  - each level requires at least 5 answered items;
 *  - at least 70% accuracy within the level (correct / answered);
 *  - all lower levels must meet the same rule before a higher level is awarded;
 *  - unanswered items are excluded from the denominator, never counted correct.
 * If A1 mastery is not established, the reported floor is A1 with explicit
 * "not yet mastered" evidence rather than an invented pre-A1 label.
 */
export function estimateCefr(levelStats, { psychometric = null } = {}) {
  const evidence = evaluateLevelEvidence(levelStats);
  let masteredThroughIndex = -1;
  let firstUnmet = null;

  for (let index = 0; index < evidence.length; index += 1) {
    const entry = evidence[index];
    if (entry.mastered) {
      masteredThroughIndex = index;
    } else {
      firstUnmet = entry;
      break;
    }
  }

  const masteryEstablished = masteredThroughIndex >= 0;
  const estimatedLevel = masteryEstablished ? LEVELS[masteredThroughIndex] : 'A1';
  const firstUnmetLevel = firstUnmet?.level ?? null;
  const estimatedEntry = evidence.find((entry) => entry.level === estimatedLevel);
  const nextLevel = firstUnmetLevel;
  const recommendedLevel = firstUnmetLevel ?? estimatedLevel;

  const totalAnswered = evidence.reduce((sum, entry) => sum + entry.answered, 0);
  const totalQuestions = evidence.reduce((sum, entry) => sum + entry.total, 0);
  const levelsWithEvidence = evidence.filter((entry) => entry.sufficientEvidence).length;
  const difficultyCoverage = totalQuestions === 0 ? 0 : levelsWithEvidence / evidence.length;
  const completion = totalQuestions === 0 ? 0 : totalAnswered / totalQuestions;
  const borderline = Boolean(firstUnmet?.borderline)
    || (masteryEstablished && estimatedEntry?.accuracy !== undefined && estimatedEntry.accuracy < 0.8 && firstUnmet?.accuracy >= 0.6);

  // Consistency: how cleanly the mastered prefix matches the observed evidence.
  const mismatches = evidence.filter((entry) => {
    const levelIndex = LEVELS.indexOf(entry.level);
    const shouldBeMastered = levelIndex <= masteredThroughIndex;
    if (!entry.sufficientEvidence || entry.answered === 0) return false;
    return entry.mastered !== shouldBeMastered;
  }).length;
  const consistency = Math.max(0, 1 - mismatches / evidence.length);

  const evidenceScore = Math.round(
    (Math.min(1, totalAnswered / 50) * 0.4
      + difficultyCoverage * 0.35
      + consistency * 0.25) * 100,
  );

  let confidenceLevel = 'moderate';
  if (!masteryEstablished || totalAnswered < MIN_LEVEL_ITEMS || levelsWithEvidence <= 2) {
    confidenceLevel = 'low';
  } else if (
    confidenceLevel === 'moderate'
    && totalAnswered >= 45
    && levelsWithEvidence === evidence.length
    && !borderline
    && consistency >= 0.85
    && (estimatedEntry?.accuracy ?? 0) >= 0.8
  ) {
    confidenceLevel = 'high';
  }

  const notes = [];
  if (!masteryEstablished) {
    notes.push(
      `A1 mastery (at least ${MIN_LEVEL_ITEMS} answered items at ${Math.round(CEFR_MASTERY_THRESHOLD * 100)}%) was not established. The result is shown at the A1 floor as a provisional placement, not a claim of A1 mastery.`,
    );
  }
  if (firstUnmet && !firstUnmet.sufficientEvidence) {
    notes.push(
      `${firstUnmet.level} has only ${firstUnmet.answered} answered item${firstUnmet.answered === 1 ? '' : 's'}; at least ${MIN_LEVEL_ITEMS} are required before awarding ${firstUnmet.level} mastery.`,
    );
  } else if (firstUnmet) {
    notes.push(
      `${firstUnmet.level} accuracy is ${Math.round(firstUnmet.accuracy * 100)}% (threshold ${Math.round(CEFR_MASTERY_THRESHOLD * 100)}%), so placement stops before ${firstUnmet.level}.`,
    );
  }
  if (borderline) {
    notes.push('Performance near the mastery threshold makes this placement borderline; expect it to move with more evidence.');
  }
  if (totalQuestions > 0 && totalAnswered < totalQuestions) {
    notes.push(`${totalQuestions - totalAnswered} unanswered item${totalQuestions - totalAnswered === 1 ? ' was' : 's were'} excluded from accuracy and reduce evidence coverage.`);
  }
  if (psychometric?.available) {
    notes.push(`Provisional Rasch-style ability estimate: ${psychometric.abilityLogits.toFixed(2)} logits (uncalibrated supplementary evidence).`);
  }

  return {
    level: estimatedLevel,
    masteryEstablished,
    masteryAchieved: masteryEstablished,
    confidence: confidenceLevel,
    confidenceDetail: {
      level: confidenceLevel,
      score: evidenceScore,
      factors: {
        answered: totalAnswered,
        totalQuestions,
        completion: Number(completion.toFixed(3)),
        difficultyCoverage: Number(difficultyCoverage.toFixed(3)),
        levelsWithEvidence,
        consistency: Number(consistency.toFixed(3)),
      },
    },
    borderline,
    nextLevel,
    recommendedLevel,
    masteredThrough: masteredThroughIndex >= 0 ? LEVELS[masteredThroughIndex] : null,
    firstUnmetLevel,
    overallAccuracy: null,
    threshold: CEFR_MASTERY_THRESHOLD,
    minItemsPerLevel: MIN_LEVEL_ITEMS,
    reasoning: evidence,
    notes,
  };
}
