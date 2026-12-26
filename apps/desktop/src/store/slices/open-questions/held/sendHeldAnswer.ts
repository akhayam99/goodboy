import { formatError } from '@goodboy/ui';
import type { OpenQuestionId } from '@goodboy/types';
import { toAttachmentInputs } from '../../../../features/attachments/pendingAttachment';
import { answerDraft } from '../../../../features/context/answerDraft';
import type { SliceDeps } from '../../../slice-types';
import { CHECK_STATE } from '../../notifications/errorRecovery';
import { answerFiles } from '../answerFiles';
import { OpenQuestionDeliveryError } from '../openQuestionDeliveryError';
import { QuestionNotAskedError } from '../questionNotAskedError';
import { answerNotAsked } from './answerNotAsked';
import type { HeldAnswer } from './heldAnswer';
import { claimHeldAnswer } from './claimHeldAnswer';
import { removeHeldAnswer } from './removeHeldAnswer';
import { sentAnswers } from './sentAnswers';

export type SendHeldAnswerParams = {
  readonly questionId: OpenQuestionId;
};

type EntryParams = {
  readonly entry: HeldAnswer;
};

const saving = new Map<OpenQuestionId, Promise<void>>();

export const savingAnswers = (): ReadonlyArray<Promise<void>> => [...saving.values()];

export const sendHeldAnswer = ({ set, get }: SliceDeps) => {
  const deliver = async ({ entry }: EntryParams): Promise<void> => {
    const { questionId, sessionId, askerId, questionText, answer, ownText } = entry;
    let markSaved = (): void => undefined;
    saving.set(
      questionId,
      new Promise((resolve) => {
        markSaved = resolve;
      }),
    );
    const onSaved = (): void => {
      sentAnswers.add({ entry });
      answerDraft.settle({ questionId });
      removeHeldAnswer({ set, questionId });
      markSaved();
    };
    try {
      answerFiles.stage({
        questionId,
        inputs: await toAttachmentInputs(answerDraft.filesOf({ questionId })),
      });
      await get().answerOpenQuestions(
        sessionId,
        [{ id: questionId, text: questionText, answer }],
        askerId,
        onSaved,
      );
    } catch (cause) {
      if (cause instanceof OpenQuestionDeliveryError) {
        void get().emitNotification({
          kind: 'error',
          severity: 'warning',
          title: "Your answer is saved, but the agent didn't get it",
          body: cause.message,
          sessionId,
          coalesceKey: `answer-delivery:${sessionId}`,
        });
        return;
      }
      if (cause instanceof QuestionNotAskedError) {
        removeHeldAnswer({ set, questionId });
        answerDraft.drop({ questionId });
        answerNotAsked({ set, get, ownText });
        return;
      }
      set((state) => ({
        failedAnswers: { ...state.failedAnswers, [questionId]: formatError(cause) },
      }));
      removeHeldAnswer({ set, questionId });
      void get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't send your answer",
        error: cause,
        sessionId,
      });
    } finally {
      markSaved();
      saving.delete(questionId);
    }
  };
  return async ({ questionId }: SendHeldAnswerParams): Promise<void> => {
    const entry = claimHeldAnswer({ set, get, questionId });
    if (entry !== null) {
      await deliver({ entry });
    }
  };
};
