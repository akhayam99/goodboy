import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
};

export const closeHelp = ({ set }: Params) => {
  return (): void => {
    set({ isHelpOpen: false });
  };
};
