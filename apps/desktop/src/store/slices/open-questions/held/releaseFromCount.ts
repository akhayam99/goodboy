import type { OpenQuestionId } from '@goodboy/types';
import type { SetFn } from '../../../slice-types';
import { holdTimers } from './holdTimers';

type Params = {
  readonly set: SetFn;
  readonly questionId: OpenQuestionId;
};

export const releaseFromCount = ({ set, questionId }: Params): void => {
  holdTimers.cancel({ questionId });
  set((state) => ({
    heldAnswers: state.heldAnswers.filter((held) => held.questionId !== questionId),
  }));
};
