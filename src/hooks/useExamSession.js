import { useCallback, useEffect, useState } from 'react';
import {
  answerQuestion,
  ensureDeadline,
  moveTo,
  submitAttempt,
  timeoutQuestion,
} from '../engine/examinationEngine.js';
import { clearDraft, saveDraft } from '../services/storageService.js';
import { createResultId } from '../utils/id.js';

export function useExamSession(initialAttempt) {
  const [attempt, setAttempt] = useState(() => ensureDeadline(initialAttempt, initialAttempt.currentIndex, Date.now()));

  const update = useCallback((updater) => {
    setAttempt((current) => {
      const next = updater(current);
      if (next.status === 'submitted' && next.result && !next.result.id) {
        return { ...next, result: { ...next.result, id: createResultId() } };
      }
      return next;
    });
  }, []);

  const answer = useCallback((index, optionIndex) => {
    update((current) => answerQuestion(current, index, optionIndex, Date.now()));
  }, [update]);

  const goTo = useCallback((index) => {
    update((current) => moveTo(current, index, Date.now()));
  }, [update]);

  const next = useCallback(() => {
    update((current) => moveTo(current, current.currentIndex + 1, Date.now()));
  }, [update]);

  const previous = useCallback(() => {
    update((current) => moveTo(current, current.currentIndex - 1, Date.now()));
  }, [update]);

  const expire = useCallback(() => {
    update((current) => {
      if (current.status !== 'in-progress') return current;
      const timedOut = timeoutQuestion(current, Date.now());
      if (timedOut.status === 'submitted' && !timedOut.result?.id) {
        return { ...timedOut, result: { ...timedOut.result, id: createResultId() } };
      }
      return timedOut;
    });
  }, [update]);

  const submit = useCallback((resultId) => {
    update((current) => {
      // Once submitted, the attempt is immutable. Repeated clicks, delayed
      // timers, or duplicate events must not rescore or create a second record.
      if (current.status === 'submitted') return current;
      const submittedAttempt = submitAttempt(current, Date.now());
      return {
        ...submittedAttempt,
        result: {
          ...submittedAttempt.result,
          id: submittedAttempt.result?.id ?? resultId ?? createResultId(),
        },
      };
    });
  }, [update]);

  useEffect(() => {
    if (attempt.status === 'in-progress') saveDraft(attempt);
    else clearDraft();
  }, [attempt]);

  return {
    attempt,
    current: attempt.questions[attempt.currentIndex],
    answer,
    goTo,
    next,
    previous,
    expire,
    submit,
  };
}