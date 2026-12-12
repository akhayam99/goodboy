import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
};

export const toggleHelp = ({ set }: Params) => {
  return (): void => {
    set((state) => ({ isHelpOpen: !state.isHelpOpen }));
  };
};
