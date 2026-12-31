import { LEVELS } from './constants.js';
import { isActiveQuestion, normalizeQuestionMetadata } from './itemDifficulty.js';
import A1_QUESTIONS from '../data/questions/a1.json';
import A2_QUESTIONS from '../data/questions/a2.json';
import B1_QUESTIONS from '../data/questions/b1.json';
import B2_QUESTIONS from '../data/questions/b2.json';
import C1_QUESTIONS from '../data/questions/c1.json';
import C2_QUESTIONS from '../data/questions/c2.json';

export function normalizeBank(questions) {
  return questions.filter(isActiveQuestion).map(normalizeQuestionMetadata);
}

export const QUESTION_BANK = {
  A1: normalizeBank(A1_QUESTIONS),
  A2: normalizeBank(A2_QUESTIONS),
  B1: normalizeBank(B1_QUESTIONS),
  B2: normalizeBank(B2_QUESTIONS),
  C1: normalizeBank(C1_QUESTIONS),
  C2: normalizeBank(C2_QUESTIONS),
};

export const ALL_QUESTIONS = LEVELS.flatMap((level) => QUESTION_BANK[level]);
