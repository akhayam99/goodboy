import { answerDraft } from '../../../../features/context/answerDraft';
import type { SliceDeps } from '../../../slice-types';
import type { HeldAnswer } from './heldAnswer';
import { releaseHeldAnswer } from './releaseHeldAnswer';
import { sentAnswers } from './sentAnswers';

export type UndoHeldAnswerParams = {
  readonly entry: HeldAnswer;
};

export const undoHeldAnswer = ({ set, get }: SliceDeps) => {
  return async ({ entry }: UndoHeldAnswerParams): Promise<boolean> => {
    if (releaseHeldAnswer({ set, get, entry })) {
      return true;
    }
    if (!sentAnswers.has({ entry })) {
      return false;
    }
    const { questionId, sessionId, ownText, ticks } = entry;
    const result = await get().takeAnswerBack({ sessionId, questionIds: [questionId] });
    if (result !== 'reopened') {
      return false;
    }
    if (ownText !== '') {
      answerDraft.write({ questionId, text: ownText });
    }
    answerDraft.takeBack({ questionId, ticks });
    set({ undoneAnswer: { questionId, sessionId, atMs: Date.now() } });
    return true;
  };
};
