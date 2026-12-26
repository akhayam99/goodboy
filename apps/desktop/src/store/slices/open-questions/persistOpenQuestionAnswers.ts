import type { OpenQuestionId, SessionId } from '@goodboy/types';
import { markOpenQuestionAnswered } from '@goodboy/db';
import { removeQuestionsFromSlot } from '@goodboy/core/context';
import { tauriDatabase } from '../../../shared/lib/db';
import { announceSessionFact } from '../../../shared/lib/dataChanged/announceSessionFact';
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

type IndexParams = {
  readonly index: number;
};

export const persistOpenQuestionAnswers = async ({
  get,
  sessionId,
  pairs,
}: PersistOpenQuestionAnswersParams): Promise<void> => {
  const outcomes = await Promise.allSettled(
    pairs.map((pair) => markOpenQuestionAnswered(tauriDatabase, pair.id, pair.answer)),
  );
  const wasAsked = ({ index }: IndexParams): boolean => {
    const outcome = outcomes[index];
    return outcome?.status === 'fulfilled' && outcome.value !== false;
  };
  const answered = pairs.filter((_, index) => wasAsked({ index }));
  if (answered.length > 0) {
    announceSessionFact({ kind: 'open-question', sessionId });
    const isSlotChanged = await removeQuestionsFromSlot(
      tauriDatabase,
      sessionId,
      answered.map((pair) => pair.text),
    );
    await get().loadSessionOpenQuestions(sessionId);
    await get().loadSessionAnsweredQuestions(sessionId);
    if (isSlotChanged) {
      await get().loadSessionSlots(sessionId);
    }
  }
  const failure = outcomes.find(
    (outcome): outcome is PromiseRejectedResult => outcome.status === 'rejected',
  );
  if (failure !== undefined) {
    throw failure.reason;
  }
  if (answered.length === 0) {
    await get().loadSessionOpenQuestions(sessionId);
    throw new QuestionNotAskedError();
  }
};
