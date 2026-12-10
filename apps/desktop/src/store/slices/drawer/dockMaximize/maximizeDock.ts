import type { SetFn } from '../types';
import type { WorkspaceToolKind } from '../state';

type Params = {
  readonly set: SetFn;
};

type MaximizeParams = {
  readonly kind: WorkspaceToolKind;
};

export const maximizeDock = ({ set }: Params) => {
  return ({ kind }: MaximizeParams): void => {
    set((state) => (state.maximizedDock === kind ? state : { maximizedDock: kind }));
  };
};
