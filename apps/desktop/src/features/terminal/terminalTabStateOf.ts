import type { DotState } from '@goodboy/ui';
import type { TerminalTab } from '../../shared/types/terminal';
import type { TerminalRun } from '../../store/slices/terminal/state';
import { isStopExitCode } from '../scripts/isStopExitCode';
import type { TerminalExit } from './TerminalExit';

type Params = {
  readonly tab: TerminalTab;
  readonly isBusy: boolean;
  readonly exit: TerminalExit | undefined;
  readonly run?: TerminalRun | undefined;
};

export type TerminalTabState = Extract<
  DotState,
  'running' | 'idle' | 'stopped' | 'failed' | 'needsYou'
>;

export const terminalTabStateOf = ({ tab, isBusy, exit, run }: Params): TerminalTabState => {
  if (tab.openError !== undefined) {
    return 'failed';
  }
  if (tab.status === 'exited') {
    return 'stopped';
  }
  if (isBusy) {
    return run?.phase === 'quiet' ? 'needsYou' : 'running';
  }
  if (exit === undefined || exit.code === 0 || isStopExitCode({ exitCode: exit.code })) {
    return 'idle';
  }
  return 'failed';
};

type WordsParams = Omit<Params, 'isBusy' | 'run'> & {
  readonly state: TerminalTabState;
};

export const terminalTabStateWords = ({ state, exit, tab }: WordsParams): string => {
  if (state === 'running') {
    return 'Running';
  }
  if (state === 'needsYou') {
    return 'Running, no port yet';
  }
  if (state === 'stopped') {
    return 'Exited';
  }
  if (state === 'failed') {
    return tab.openError === undefined
      ? `Last command failed, exit ${exit?.code ?? 1}`
      : 'Failed to open';
  }
  return 'Idle';
};
