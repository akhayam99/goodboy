import type { SliceDeps } from '../../slice-types';
import type { TerminalRun } from './state';

type Deps = Pick<SliceDeps, 'set'>;

type StartParams = {
  readonly terminalId: string;
  readonly run: Pick<TerminalRun, 'scriptName' | 'projectName' | 'sessionId' | 'startedAt'>;
};

export const startTerminalRun = ({ set }: Deps) => {
  return ({ terminalId, run }: StartParams): void => {
    set((state) => ({
      terminalRuns: {
        ...state.terminalRuns,
        [terminalId]: { ...run, phase: 'waiting', url: null, exitCode: null, tail: [] },
      },
    }));
  };
};
