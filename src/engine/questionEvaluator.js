/**
 * Evaluates one question response without ever turning a missing, invalid, or
 * out-of-range selection into a correct answer. Unanswered and invalid answers
 * stay unanswered and are therefore excluded from accuracy denominators.
 */
export function isValidOptionIndex(question, optionIndex) {
  if (!question || !Array.isArray(question.options)) return false;
  return Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < question.options.length;
}

export function normalizeSelectedIndex(question, optionIndex) {
  return isValidOptionIndex(question, optionIndex) ? optionIndex : null;
}

export function evaluateQuestion(question, response = {}) {
  const selectedRaw = response && typeof response === 'object'
    ? response.selectedIndex
    : undefined;
  const answeredFlag = response && typeof response === 'object'
    ? response.answered !== false
    : true;
  const selectedIndex = normalizeSelectedIndex(question, selectedRaw);
  const validCorrectIndex = isValidOptionIndex(question, question?.correctIndex);

  if (!answeredFlag || selectedIndex === null || !validCorrectIndex) {
    return {
      answered: false,
      isCorrect: null,
      status: 'unanswered',
      selectedIndex: answeredFlag ? selectedIndex : null,
      invalidAnswer: Boolean(answeredFlag && selectedRaw !== null && selectedRaw !== undefined && selectedIndex === null),
      invalidQuestion: !validCorrectIndex,
    };
  }

  const isCorrect = selectedIndex === question.correctIndex;
  return {
    answered: true,
    isCorrect,
    status: isCorrect ? 'correct' : 'incorrect',
    selectedIndex,
    invalidAnswer: false,
    invalidQuestion: false,
  };
}
