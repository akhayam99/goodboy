import { getOpenQuestionById } from '@goodboy/db';
import { currentWindowLabel, isMainWindow } from '../../../../features/workspace/window';
import type { SliceDeps } from '../../../slice-types';
import { tauriDatabase } from '../../../../shared/lib/db';
import { CHECK_STATE } from '../../notifications/errorRecovery';
import { OpenQuestionDeliveryError } from '../openQuestionDeliveryError';
import { persistOpenQuestionAnswers } from '../persistOpenQuestionAnswers';
import { QuestionNotAskedError } from '../questionNotAskedError';
import { answerNotAsked } from './answerNotAsked';
import { writtenAnswers, type WrittenAnswer } from './writtenAnswers';

type AnswerParams = {
  readonly written: WrittenAnswer;
};

const LEFT_BEHIND_MS = 15_000;

export const sendWrittenAnswers = ({ set, get }: SliceDeps) => {
  const deliver = async ({ written }: AnswerParams): Promise<void> => {
    const { questionId, sessionId, askerId, questionText, answer } = written;
    const pairs = [{ id: questionId, text: questionText, answer }];
    const drop = (): void => writtenAnswers.drop({ questionId });
    try {
      if (get().sessions.some((session) => session.id === sessionId)) {
        await get().answerOpenQuestions(sessionId, pairs, askerId, drop);
        return;
      }
      await persistOpenQuestionAnswers({ get, sessionId, pairs });
      drop();
    } catch (cause) {
      if (!(cause instanceof QuestionNotAskedError)) {
        throw cause;
      }
      const kept = await getOpenQuestionById({ db: tauriDatabase, id: questionId });
      drop();
      if (kept?.userAnswer !== answer) {
        answerNotAsked({ set, get, ownText: answer });
      }
    }
  };
  const sendWritten = async ({ written }: AnswerParams): Promise<void> => {
    try {
      await deliver({ written });
    } catch (cause) {
      if (cause instanceof OpenQuestionDeliveryError) {
        return;
      }
      void get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't send the answer you gave before",
        error: cause,
        coalesceKey: `written-answer:${written.questionId}`,
      });
    }
  };
  return async (): Promise<void> => {
    const label = currentWindowLabel();
    const now = Date.now();
    const held = get().heldAnswers;
    const left = writtenAnswers
      .read()
      .filter(
        (written) =>
          !held.some((entry) => entry.questionId === written.questionId) &&
          (written.windowLabel === label ||
            (isMainWindow() && now - written.heldAtMs > LEFT_BEHIND_MS)),
      );
    for (const written of left) {
      await sendWritten({ written });
    }
  };
};
