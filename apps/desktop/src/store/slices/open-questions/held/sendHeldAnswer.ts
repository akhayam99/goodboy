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
import { releaseFromCount } from './releaseFromCount';
import { sentAnswers } from './sentAnswers';
import { undoIdOf } from './undoIdOf';
import { writtenAnswers } from './writtenAnswers';

export type SendHeldAnswerParams = {
  readonly questionId: OpenQuestionId;
};

type EntryParams = {
  readonly entry: HeldAnswer;
};

const saving = new Map<OpenQuestionId, Promise<void>>();

const underway = new Set<OpenQuestionId>();

export const underwayAnswers = (): ReadonlySet<OpenQuestionId> => underway;

export const savingAnswers = (): ReadonlyArray<Promise<void>> => [...saving.values()];

export const sendHeldAnswer = ({ set, get }: SliceDeps) => {
  const deliver = async ({ entry }: EntryParams): Promise<void> => {
    const { questionId, sessionId, askerId, questionText, answer, ownText } = entry;
    if (!get().sessions.some((session) => session.id === sessionId)) {
      removeHeldAnswer({ set, questionId });
      return;
    }
    underway.add(questionId);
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
      releaseFromCount({ set, questionId });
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
      writtenAnswers.drop({ questionId });
    } catch (cause) {
      if (cause instanceof OpenQuestionDeliveryError) {
        writtenAnswers.drop({ questionId });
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
      underway.delete(questionId);
    }
  };
  return async ({ questionId }: SendHeldAnswerParams): Promise<void> => {
    const entry = claimHeldAnswer({ set, get, questionId });
    if (entry !== null) {
      get().hideUndoToast({ id: undoIdOf({ entry }) });
      await deliver({ entry });
    }
  };
};
