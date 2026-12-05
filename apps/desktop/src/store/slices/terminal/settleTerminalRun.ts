import type { SliceDeps } from '../../slice-types';
import type { TerminalRun } from './state';

type Deps = Pick<SliceDeps, 'set'>;

type SettleParams = {
  readonly terminalId: string;
  readonly outcome: Pick<TerminalRun, 'phase'> &
    Partial<Pick<TerminalRun, 'url' | 'exitCode' | 'tail'>>;
};

export const settleTerminalRun = ({ set }: Deps) => {
  return ({ terminalId, outcome }: SettleParams): void => {
    set((state) => {
      const run = state.terminalRuns[terminalId];
      if (run === undefined || run.phase !== 'waiting') {
        return {};
      }
      return { terminalRuns: { ...state.terminalRuns, [terminalId]: { ...run, ...outcome } } };
    });
  };
};
