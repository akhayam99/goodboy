import type { SetFn } from './types';

type FactoryParams = {
  readonly set: SetFn;
};

export const clearQuestionFocus = ({ set }: FactoryParams) => {
  return () => {
    set(() => ({ questionFocusTarget: null }));
  };
};
