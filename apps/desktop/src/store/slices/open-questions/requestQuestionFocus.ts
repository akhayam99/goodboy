import type { OpenQuestionId } from '@goodboy/types';
import type { SetFn } from './types';

type FactoryParams = {
  readonly set: SetFn;
};

type FocusParams = {
  readonly questionId: OpenQuestionId;
};

export const requestQuestionFocus = ({ set }: FactoryParams) => {
  return ({ questionId }: FocusParams) => {
    set(() => ({ questionFocusTarget: questionId }));
  };
};
