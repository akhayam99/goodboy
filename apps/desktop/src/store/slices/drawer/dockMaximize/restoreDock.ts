import type { SetFn } from '../types';

type Params = {
  readonly set: SetFn;
};

export const restoreDock = ({ set }: Params) => {
  return (): void => {
    set((state) => ((state.maximizedDock ?? null) === null ? state : { maximizedDock: null }));
  };
};
