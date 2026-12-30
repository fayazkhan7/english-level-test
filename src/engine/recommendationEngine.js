import { CATEGORY_INFO, CEFR_MASTERY_THRESHOLD, LEVELS, MIN_LEVEL_ITEMS } from './constants.js';

const WEAK_THRESHOLD = CEFR_MASTERY_THRESHOLD;

const LEVEL_RECOMMENDATIONS = {
  A1: {
    title: 'Build A1 foundations',
    detail:
      'Focus on basic grammar, everyday vocabulary, and simple sentence practice. Short, repetitive drills with immediate feedback will help make core structures automatic.',
    focusAreas: ['Basic grammar', 'Everyday vocabulary', 'Simple sentences'],
  },
  A2: {
    title: 'Strengthen A2 communication',
    detail:
      'Work on articles, prepositions, past tense, and everyday conversations. Practice short dialogues and common situational phrases to build reliable basic communication.',
    focusAreas: ['Articles', 'Prepositions', 'Past tense', 'Everyday conversations'],
  },
  B1: {
    title: 'Extend B1 range',
    detail:
      'Study conditionals, present perfect, reported speech, and intermediate vocabulary. Use connected texts and short writing tasks to combine structures meaningfully.',
    focusAreas: ['Conditionals', 'Present perfect', 'Reported speech', 'Intermediate vocabulary'],
  },
  B2: {
    title: 'Refine B2 accuracy',
    detail:
      'Practise passive constructions, complex sentences, phrasal verbs, and advanced vocabulary. Analyse model texts and paraphrase to improve control and range.',
    focusAreas: ['Passive constructions', 'Complex sentences', 'Phrasal verbs', 'Advanced vocabulary'],
  },
  C1: {
    title: 'Develop C1 nuance',
    detail:
      'Explore nuanced grammar, collocations, idiomatic expressions, and complex reading. Discuss abstract topics and edit your own writing to sharpen precision and style.',
    focusAreas: ['Nuanced grammar', 'Collocations', 'Idiomatic expressions', 'Complex reading'],
  },
  C2: {
    title: 'Polish C2 precision',
    detail:
      'Read advanced texts, study precise vocabulary, and examine subtle grammatical distinctions. Practice summarising, criticising, and producing nuanced written and spoken work.',
    focusAreas: ['Advanced reading', 'Precise vocabulary', 'Subtle grammatical distinctions'],
  },
};

const CATEGORY_RECOMMENDATIONS = {
  grammar: {
    title: 'Targeted grammar practice',
    detail:
      'Your grammar accuracy suggests a focused review of form, tense, and usage. Work through short explanations, then complete controlled practice followed by free production.',
    focusAreas: ['Grammar forms', 'Error correction', 'Guided practice'],
  },
  vocabulary: {
    title: 'Vocabulary in context',
    detail:
      'Your vocabulary results point to a need for more word knowledge in context. Learn collocations, review words in sentences, and use new vocabulary in speaking and writing.',
    focusAreas: ['Word meaning', 'Collocations', 'Contextual use'],
  },
  reading: {
    title: 'Reading comprehension',
    detail:
      'Your reading results suggest building confidence with shorter texts and clearer inference questions. Practice previewing, scanning, and summarising what you read.',
    focusAreas: ['Reading fluency', 'Inference', 'Summarising'],
  },
  'sentence-structure': {
    title: 'Sentence structure',
    detail:
      'Your sentence-structure results suggest reviewing word order, clause combining, and clarity. Practice combining short sentences and checking for focus and agreement.',
    focusAreas: ['Word order', 'Clause combining', 'Clarity'],
  },
  comprehension: {
    title: 'Deeper comprehension',
    detail:
      'Your comprehension results suggest practising inference, main idea, and writer-stance questions. Read with a purpose and justify your answers using evidence from the text.',
    focusAreas: ['Inference', 'Main idea', 'Writer stance'],
  },
};

function answeredAccuracy(entry) {
  return Number(entry?.answered ?? 0) === 0 ? 0 : Number(entry.correct ?? 0) / Number(entry.answered);
}

export function buildRecommendations({
  estimatedLevel,
  recommendedLevel,
  masteryEstablished = true,
  levelAccuracy,
  categoryAccuracy,
  overallAccuracy,
}) {
  const recommendations = [];
  const estimatedIndex = LEVELS.indexOf(estimatedLevel);
  const targetLevel = recommendedLevel ?? LEVELS[estimatedIndex + 1] ?? null;

  if (targetLevel && targetLevel !== estimatedLevel) {
    const template = LEVEL_RECOMMENDATIONS[targetLevel];
    recommendations.push({
      id: `next-level-${targetLevel}`,
      scope: 'level',
      level: targetLevel,
      category: null,
      title: `Recommended next level: ${targetLevel}`,
      detail: template.detail,
      focusAreas: template.focusAreas,
      accuracy: null,
      priority: 'high',
    });
  } else if (targetLevel) {
    const template = LEVEL_RECOMMENDATIONS[targetLevel];
    recommendations.push({
      id: `consolidate-${targetLevel}`,
      scope: 'level',
      level: targetLevel,
      category: null,
      title: masteryEstablished
        ? `Maintain and extend ${targetLevel}`
        : `Consolidate ${targetLevel} foundations`,
      detail: template.detail,
      focusAreas: template.focusAreas,
      accuracy: null,
      priority: masteryEstablished ? 'low' : 'high',
    });
  }

  const weakLevels = levelAccuracy
    .filter((entry) => Number(entry.answered ?? 0) > 0 && entry.accuracy < WEAK_THRESHOLD)
    .filter((entry) => entry.level !== targetLevel)
    .sort((a, b) => {
      const aRelevant = LEVELS.indexOf(a.level) <= estimatedIndex ? 0 : 1;
      const bRelevant = LEVELS.indexOf(b.level) <= estimatedIndex ? 0 : 1;
      if (aRelevant !== bRelevant) return aRelevant - bRelevant;
      return a.accuracy - b.accuracy;
    })
    .slice(0, 3);

  for (const entry of weakLevels) {
    const template = LEVEL_RECOMMENDATIONS[entry.level];
    recommendations.push({
      id: `level-${entry.level}`,
      scope: 'level',
      level: entry.level,
      category: null,
      title: template.title,
      detail: template.detail,
      focusAreas: template.focusAreas,
      accuracy: entry.accuracy,
      answered: entry.answered,
      priority: entry.accuracy < 0.5 ? 'high' : 'medium',
    });
  }

  const weakCategories = categoryAccuracy
    .filter((entry) => Number(entry.answered ?? 0) > 0 && answeredAccuracy(entry) < WEAK_THRESHOLD)
    .sort((a, b) => answeredAccuracy(a) - answeredAccuracy(b))
    .slice(0, 2);

  for (const entry of weakCategories) {
    const template = CATEGORY_RECOMMENDATIONS[entry.category];
    if (!template) continue;
    recommendations.push({
      id: `category-${entry.category}`,
      scope: 'category',
      level: null,
      category: entry.category,
      title: template.title,
      detail: template.detail,
      focusAreas: template.focusAreas,
      accuracy: answeredAccuracy(entry),
      answered: entry.answered,
      priority: answeredAccuracy(entry) < 0.5 ? 'high' : 'medium',
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      id: 'maintenance',
      scope: 'overall',
      level: null,
      category: null,
      title: 'Maintain and extend your proficiency',
      detail:
        'Your results across levels and categories are strong. Keep practising with authentic texts, discussion, and production tasks to maintain fluency and add nuance.',
      focusAreas: ['Authentic reading', 'Speaking', 'Writing'],
      accuracy: overallAccuracy,
      priority: 'low',
    });
  }

  return recommendations.slice(0, 5);
}

export function getWeaknessSummary(levelAccuracy, categoryAccuracy) {
  const grammar = categoryAccuracy.find((entry) => entry.category === 'grammar') ?? null;
  const vocabulary = categoryAccuracy.find((entry) => entry.category === 'vocabulary') ?? null;

  return {
    grammar: grammar && grammar.answered > 0 && grammar.accuracy < WEAK_THRESHOLD ? grammar : null,
    vocabulary: vocabulary && vocabulary.answered > 0 && vocabulary.accuracy < WEAK_THRESHOLD ? vocabulary : null,
    grammarLabel: grammar ? CATEGORY_INFO.grammar.label : null,
    vocabularyLabel: vocabulary ? CATEGORY_INFO.vocabulary.label : null,
  };
}

export { MIN_LEVEL_ITEMS };
