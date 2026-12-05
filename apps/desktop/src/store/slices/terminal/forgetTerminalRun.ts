import type { SliceDeps } from '../../slice-types';

type Deps = Pick<SliceDeps, 'set'>;

type ForgetParams = {
  readonly terminalId: string;
};

export const forgetTerminalRun = ({ set }: Deps) => {
  return ({ terminalId }: ForgetParams): void => {
    set((state) => {
      if (state.terminalRuns[terminalId] === undefined) {
        return {};
      }
      const { [terminalId]: _forgotten, ...rest } = state.terminalRuns;
      return { terminalRuns: rest };
    });
  };
};
