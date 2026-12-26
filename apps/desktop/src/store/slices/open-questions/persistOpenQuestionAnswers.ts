import type { AnswerClaim, OpenQuestionId, SessionId } from '@goodboy/types';
import { markOpenQuestionAnswered } from '@goodboy/db';
import { removeQuestionsFromSlot } from '@goodboy/core/context';
import { tauriDatabase } from '../../../shared/lib/db';
import { announceSessionFact } from '../../../shared/lib/dataChanged/announceSessionFact';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { QuestionNotAskedError } from './questionNotAskedError';
import type { GetFn } from './types';

export type OpenQuestionAnswerPair = {
  readonly id: OpenQuestionId;
  readonly text: string;
  readonly answer: string;
};

type PersistOpenQuestionAnswersParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly pairs: ReadonlyArray<OpenQuestionAnswerPair>;
};

type PersistParams = PersistOpenQuestionAnswersParams & {
  readonly claim: AnswerClaim;
};

type IndexParams = {
  readonly index: number;
};

const clearFromSlot = async ({
  get,
  sessionId,
  pairs,
}: PersistOpenQuestionAnswersParams): Promise<void> => {
  try {
    const isSlotChanged = await removeQuestionsFromSlot(
      tauriDatabase,
      sessionId,
      pairs.map((pair) => pair.text),
    );
    if (isSlotChanged) {
      await get().loadSessionSlots(sessionId);
    }
  } catch (error) {
    void get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't take the answered question off the context",
      error,
      sessionId,
    });
  }
};

export const persistOpenQuestionAnswers = async ({
  get,
  sessionId,
  pairs,
  claim,
}: PersistParams): Promise<ReadonlyArray<OpenQuestionAnswerPair>> => {
  const outcomes = await Promise.allSettled(
    pairs.map((pair) =>
      markOpenQuestionAnswered(tauriDatabase, pair.id, pair.answer, { source: 'user', claim }),
    ),
  );
  const wasAsked = ({ index }: IndexParams): boolean => {
    const outcome = outcomes[index];
    return outcome?.status === 'fulfilled' && outcome.value !== false;
  };
  const answered = pairs.filter((_, index) => wasAsked({ index }));
  if (answered.length > 0) {
    announceSessionFact({ kind: 'open-question', sessionId });
    await get().loadSessionOpenQuestions(sessionId);
    await get().loadSessionAnsweredQuestions(sessionId);
    await clearFromSlot({ get, sessionId, pairs: answered });
  }
  const failure = outcomes.find(
    (outcome): outcome is PromiseRejectedResult => outcome.status === 'rejected',
  );
  if (failure !== undefined && answered.length === 0) {
    throw failure.reason;
  }
  if (failure !== undefined) {
    void get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't save one of your answers",
      error: failure.reason,
      sessionId,
    });
  }
  if (answered.length === 0) {
    await get().loadSessionOpenQuestions(sessionId);
    throw new QuestionNotAskedError();
  }
  return answered;
};
