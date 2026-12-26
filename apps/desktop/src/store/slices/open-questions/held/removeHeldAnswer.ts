import type { OpenQuestionId } from '@goodboy/types';
import type { SetFn } from '../../../slice-types';
import { holdTimers } from './holdTimers';
import { writtenAnswers } from './writtenAnswers';

type Params = {
  readonly set: SetFn;
  readonly questionId: OpenQuestionId;
};

export const removeHeldAnswer = ({ set, questionId }: Params): void => {
  holdTimers.cancel({ questionId });
  writtenAnswers.drop({ questionId });
  set((state) => ({
    heldAnswers: state.heldAnswers.filter((held) => held.questionId !== questionId),
  }));
};
