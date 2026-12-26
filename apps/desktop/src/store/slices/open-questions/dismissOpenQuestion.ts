import type { OpenQuestion, SessionId } from '@goodboy/types';
import { markOpenQuestionDismissed } from '@goodboy/db';
import { removeQuestionsFromSlot } from '@goodboy/core/context';
import { tauriDatabase } from '../../../shared/lib/db';
import { announceSessionFact } from '../../../shared/lib/dataChanged/announceSessionFact';
import { storedQuestionDrafts } from '../../../features/context/storedQuestionDrafts';
import type { GetFn, SetFn } from './types';

export const BLOCKING_DISMISSAL_REFUSAL =
  "The agent stopped on this one because it can't decide it for you. Answer it to let the step carry on.";

type SettleParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
};

export const settleDismissedQuestion = async ({
  set,
  get,
  sessionId,
  question,
}: SettleParams): Promise<void> => {
  const isDismissed = await markOpenQuestionDismissed(tauriDatabase, question.id);
  if (isDismissed === false) {
    await get().loadSessionOpenQuestions(sessionId);
    await get().loadSessionAnsweredQuestions(sessionId);
    return;
  }
  announceSessionFact({ kind: 'open-question', sessionId });
  storedQuestionDrafts.forget({ questionIds: [question.id] });
  set((state) => ({
    sessionOpenQuestions: {
      ...state.sessionOpenQuestions,
      [sessionId]: (state.sessionOpenQuestions[sessionId] ?? []).filter(
        (q) => q.id !== question.id,
      ),
    },
  }));
  await get().loadSessionOpenQuestions(sessionId);
  await get().loadSessionDismissedQuestions(sessionId);
  await get().recordSessionEvent({
    sessionId,
    kind: 'question_dismissed',
    payload: { questionId: question.id, title: question.text },
  });
  const slotChanged = await removeQuestionsFromSlot(tauriDatabase, sessionId, [question.text]);
  if (slotChanged) {
    await get().loadSessionSlots(sessionId);
  }
};

export const dismissOpenQuestion = (set: SetFn, get: GetFn) => {
  return async (sessionId: SessionId, question: OpenQuestion) => {
    if (question.isBlocking) {
      void get().emitNotification({
        kind: 'error',
        severity: 'warning',
        title: "Can't dismiss this question",
        body: BLOCKING_DISMISSAL_REFUSAL,
        sessionId,
        coalesceKey: `blocking-question:${question.id}`,
      });
      return;
    }
    await settleDismissedQuestion({ set, get, sessionId, question });
  };
};
