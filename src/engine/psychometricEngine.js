import { getProvisionalDifficultyParameter } from './itemDifficulty.js';

const MIN_ABILITY = -4;
const MAX_ABILITY = 4;
const STEP = 0.05;
const PRIOR_SD = 2;

function raschProbability(theta, b) {
  return 1 / (1 + Math.exp(-(theta - b)));
}

/**
 * Deterministic bounded MAP estimate under a provisional 1PL/Rasch model.
 * Parameters are uncalibrated design priors, so this value is exposed only as
 * supplementary evidence and never replaces the transparent mastery rule.
 */
export function estimateProvisionalAbility(perQuestion) {
  const responses = (Array.isArray(perQuestion) ? perQuestion : [])
    .filter((item) => item && (item.isCorrect === true || item.isCorrect === false))
    .map((item) => ({
      isCorrect: item.isCorrect === true,
      difficultyParameter: Number.isFinite(Number(item.difficultyParameter))
        ? Number(item.difficultyParameter)
        : getProvisionalDifficultyParameter(item),
    }));

  if (responses.length === 0) {
    return {
      available: false,
      model: 'provisional-1PL-MAP',
      calibrated: false,
      answeredCount: 0,
      abilityLogits: null,
      standardError: null,
      expectedScore: null,
      note: 'No answered items were available for a provisional ability estimate.',
    };
  }

  let bestTheta = 0;
  let bestObjective = -Infinity;

  for (let theta = MIN_ABILITY; theta <= MAX_ABILITY + 1e-9; theta += STEP) {
    let logLikelihood = 0;
    for (const response of responses) {
      const probability = raschProbability(theta, response.difficultyParameter);
      logLikelihood += response.isCorrect
        ? Math.log(Math.max(probability, 1e-12))
        : Math.log(Math.max(1 - probability, 1e-12));
    }
    const prior = -(theta * theta) / (2 * PRIOR_SD * PRIOR_SD);
    const objective = logLikelihood + prior;
    if (objective > bestObjective + 1e-12) {
      bestObjective = objective;
      bestTheta = theta;
    }
  }

  let information = 0;
  let expectedScore = 0;
  for (const response of responses) {
    const probability = raschProbability(bestTheta, response.difficultyParameter);
    information += probability * (1 - probability);
    expectedScore += probability;
  }

  const standardError = information > 1e-9 ? 1 / Math.sqrt(information) : null;

  return {
    available: true,
    model: 'provisional-1PL-MAP',
    calibrated: false,
    answeredCount: responses.length,
    abilityLogits: Number(bestTheta.toFixed(2)),
    standardError: standardError === null ? null : Number(standardError.toFixed(2)),
    expectedScore: Number(expectedScore.toFixed(2)),
    note: 'Provisional Rasch-style MAP estimate using uncalibrated design difficulty parameters. Supplementary evidence only.',
  };
}

export { raschProbability };
