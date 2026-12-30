import A1_QUESTIONS from './a1.json';
import A2_QUESTIONS from './a2.json';
import B1_QUESTIONS from './b1.json';
import B2_QUESTIONS from './b2.json';
import C1_QUESTIONS from './c1.json';
import C2_QUESTIONS from './c2.json';

export { A1_QUESTIONS, A2_QUESTIONS, B1_QUESTIONS, B2_QUESTIONS, C1_QUESTIONS, C2_QUESTIONS };

export const QUESTIONS_BY_LEVEL = {
  A1: A1_QUESTIONS,
  A2: A2_QUESTIONS,
  B1: B1_QUESTIONS,
  B2: B2_QUESTIONS,
  C1: C1_QUESTIONS,
  C2: C2_QUESTIONS,
};

export const ALL_QUESTIONS = Object.values(QUESTIONS_BY_LEVEL).flat();