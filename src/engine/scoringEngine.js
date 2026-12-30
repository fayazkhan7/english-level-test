import { LEVEL_INFO } from './constants.js';
import { evaluateQuestion } from './questionEvaluator.js';
import {
  buildCategoryStats,
  buildLevelStats,
  buildTypeStats,
  calculateOverallScore,
  rankAreas,
} from './scoreCalculator.js';
import { estimateCefr } from './cefrEstimator.js';
import { estimateProvisionalAbility } from './psychometricEngine.js';
import { estimateIelts } from './ieltsEstimator.js';
import { buildRecommendations, getWeaknessSummary } from './recommendationEngine.js';
import { formatResultSummary } from './resultFormatter.js';

export function evaluateAttemptQuestions(attempt) {
  return attempt.questions.map((question, index) => {
    const evaluation = evaluateQuestion(question, {
      selectedIndex: question.selectedIndex,
      answered: question.answered === true,
    });
    return {
      index,
      questionId: question.id,
      level: question.level,
      category: question.category,
      type: question.type,
      difficulty: question.difficulty,
      difficultyParameter: question.difficultyParameter,
      question: question.question,
      passage: question.passage ?? null,
      comparison: question.comparison ?? null,
      stage: question.stage ?? null,
      timeLimitMs: question.timeLimitMs ?? null,
      options: question.options,
      selectedIndex: evaluation.selectedIndex,
      correctIndex: question.correctIndex,
      answered: evaluation.answered,
      isCorrect: evaluation.isCorrect,
      status: evaluation.status,
      invalidAnswer: evaluation.invalidAnswer,
      explanation: question.explanation,
      timedOut: Boolean(question.timedOut),
      answeredAt: question.answeredAt ?? null,
    };
  });
}

export function scoreAttempt(attempt, submittedAt = new Date()) {
  const perQuestion = evaluateAttemptQuestions(attempt);
  const score = calculateOverallScore(perQuestion);
  const levelAccuracy = buildLevelStats(perQuestion);
  const categoryAccuracy = buildCategoryStats(perQuestion);
  const typeAccuracy = buildTypeStats(perQuestion);
  const psychometric = estimateProvisionalAbility(perQuestion);

  const cefr = estimateCefr(levelAccuracy, { psychometric });
  const ielts = estimateIelts({
    estimatedLevel: cefr.level,
    levelAccuracy,
    consistency: cefr.confidenceDetail.factors.consistency,
    answered: score.answered,
    total: score.total,
  });
  const recommendations = buildRecommendations({
    estimatedLevel: cefr.level,
    recommendedLevel: cefr.recommendedLevel,
    masteryEstablished: cefr.masteryEstablished,
    levelAccuracy,
    categoryAccuracy,
    overallAccuracy: score.accuracy,
  });
  const weaknesses = getWeaknessSummary(levelAccuracy, categoryAccuracy);
  const areas = rankAreas(levelAccuracy, categoryAccuracy);

  const recommendedImprovementAreas = [
    ...new Set(recommendations.flatMap((recommendation) => recommendation.focusAreas)),
  ];

  const submittedTime = new Date(submittedAt).getTime();
  const startedTime = new Date(attempt.startedAt).getTime();
  const durationSeconds = Number.isFinite(submittedTime) && Number.isFinite(startedTime)
    ? Math.max(0, Math.round((submittedTime - startedTime) / 1000))
    : 0;

  const result = {
    examId: attempt.examId,
    version: attempt.version,
    startedAt: attempt.startedAt,
    submittedAt: new Date(submittedAt).toISOString(),
    durationSeconds,
    totalQuestions: score.total,
    answered: score.answered,
    correct: score.correct,
    incorrect: score.incorrect,
    unanswered: score.unanswered,
    percentage: score.percentage,
    overallAccuracy: score.accuracy,
    completionRate: score.completionRate,
    estimatedLevel: cefr.level,
    levelName: LEVEL_INFO[cefr.level].name,
    levelDescriptor: LEVEL_INFO[cefr.level].descriptor,
    cefrConfidence: cefr.confidence,
    cefrConfidenceDetail: cefr.confidenceDetail,
    cefrBorderline: cefr.borderline,
    cefrNextLevel: cefr.nextLevel,
    cefrRecommendedLevel: cefr.recommendedLevel,
    cefrMasteryEstablished: cefr.masteryEstablished,
    cefrMasteredThrough: cefr.masteredThrough,
    cefrReasoning: cefr.reasoning,
    cefrNotes: cefr.notes,
    cefrThreshold: cefr.threshold,
    cefrMinItemsPerLevel: cefr.minItemsPerLevel,
    ielts,
    psychometric,
    levelAccuracy,
    categoryAccuracy,
    typeAccuracy,
    strongestAreas: areas.strongestAreas,
    weakestAreas: areas.weakestAreas,
    grammarWeakness: weaknesses.grammar,
    vocabularyWeakness: weaknesses.vocabulary,
    recommendedImprovementAreas,
    recommendations,
    perQuestion,
  };

  return {
    ...result,
    display: formatResultSummary(result),
  };
}
