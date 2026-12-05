import type { OpenQuestion, OpenQuestionId, SessionId } from '@goodboy/types';
import { reopenUndeliveredAnswer } from '@goodboy/db';
import { addQuestionsToSlot } from '@goodboy/core/context';
import { tauriDatabase } from '../../../shared/lib/db';
import { announceSessionFact } from '../../../shared/lib/dataChanged/announceSessionFact';
import type { GetFn, SliceDeps } from '../../slice-types';

export type TakeAnswerBackParams = {
  readonly sessionId: SessionId;
  readonly questionIds: ReadonlyArray<OpenQuestionId>;
};

export type TakeAnswerBackResult = 'reopened' | 'refused';

type ReopenedParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly questions: ReadonlyArray<OpenQuestion>;
};

const settleReopened = async ({ get, sessionId, questions }: ReopenedParams): Promise<void> => {
  announceSessionFact({ kind: 'open-question', sessionId });
  await get().loadSessionOpenQuestions(sessionId);
  await get().loadSessionAnsweredQuestions(sessionId);
  const isSlotChanged = await addQuestionsToSlot(
    tauriDatabase,
    sessionId,
    questions.map((question) => question.text),
  );
  if (isSlotChanged) {
    await get().loadSessionSlots(sessionId);
  }
};

export const takeAnswerBack = ({ get }: SliceDeps) => {
  return async ({
    sessionId,
    questionIds,
  }: TakeAnswerBackParams): Promise<TakeAnswerBackResult> => {
    const answered = get().sessionAnsweredQuestions[sessionId] ?? [];
    const questions = answered.filter((question) => questionIds.includes(question.id));
    if (questions.length === 0) {
      return 'refused';
    }
    const outcomes = await Promise.all(
      questions.map((question) => reopenUndeliveredAnswer({ db: tauriDatabase, id: question.id })),
    );
    const reopened = questions.filter((_, index) => outcomes[index] === true);
    if (reopened.length === 0) {
      return 'refused';
    }
    await settleReopened({ get, sessionId, questions: reopened });
    return reopened.length === questions.length ? 'reopened' : 'refused';
  };
};
