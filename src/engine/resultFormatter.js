import { LEVEL_INFO } from './constants.js';

export function formatPercent(value, digits = 0) {
  if (!Number.isFinite(Number(value))) return '—';
  return `${(Number(value) * 100).toFixed(digits)}%`;
}

export function formatIeltsEstimate(ielts) {
  if (!ielts || !ielts.available || !ielts.range) return 'Not estimated';
  return `${ielts.range.min.toFixed(1)}–${ielts.range.max.toFixed(1)} (midpoint ${ielts.band.toFixed(1)})`;
}

/**
 * Produces deterministic display-ready strings and keeps UI formatting out of
 * the scoring rules. Pure function of its input result.
 */
export function formatResultSummary(result) {
  if (!result || typeof result !== 'object') {
    return {
      cefrLabel: 'Not available',
      cefrConfidenceLabel: 'Not available',
      ieltsLabel: 'Not estimated',
      accuracyLabel: '0%',
      countsLabel: '0 correct · 0 incorrect · 0 unanswered',
      recommendedLevelLabel: 'A1',
      disclaimer: 'No result data is available.',
    };
  }

  const info = LEVEL_INFO[result.estimatedLevel] ?? LEVEL_INFO.A1;
  const confidence = result.cefrConfidence ?? result.cefrConfidenceDetail?.level ?? 'moderate';
  const recommended = result.cefrRecommendedLevel ?? result.cefrNextLevel ?? result.estimatedLevel ?? 'A1';
  const answered = Number(result.answered ?? (Number(result.correct ?? 0) + Number(result.incorrect ?? 0)));

  return {
    cefrLabel: `${result.estimatedLevel ?? 'A1'} — ${info.name}`,
    cefrConfidenceLabel: `${String(confidence).charAt(0).toUpperCase()}${String(confidence).slice(1)} confidence`,
    ieltsLabel: formatIeltsEstimate(result.ielts),
    accuracyLabel: formatPercent(result.overallAccuracy ?? 0, 1),
    countsLabel: `${Number(result.correct ?? 0)} correct · ${Number(result.incorrect ?? 0)} incorrect · ${Number(result.unanswered ?? 0)} unanswered`,
    recommendedLevelLabel: recommended,
    answeredLabel: `${answered} of ${Number(result.totalQuestions ?? 0)} answered`,
    disclaimer: result.ielts?.disclaimer ?? 'This assessment is an unofficial learning indicator.',
  };
}
