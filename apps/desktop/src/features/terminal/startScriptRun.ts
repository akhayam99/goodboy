import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import type { RunnableScript } from '../scripts/buildSessionScripts';
import { openSessionTerminal } from './openSessionTerminal';
import { scriptCommandOf } from './scriptCommandOf';

type Params = {
  readonly state: Pick<
    AppStore,
    | 'addTerminalTab'
    | 'openDrawer'
    | 'terminalTabs'
    | 'setTerminalPrefill'
    | 'rememberTerminalScope'
    | 'startTerminalRun'
  >;
  readonly sessionId: SessionId;
  readonly cwd: string;
  readonly script: Pick<RunnableScript, 'name' | 'invocation' | 'relDir'>;
  readonly projectName: string;
};

export const startScriptRun = ({ state, sessionId, cwd, script, projectName }: Params): string => {
  const terminalId = openSessionTerminal({
    state,
    sessionId,
    cwd,
    prefill: scriptCommandOf({ script }),
  });
  state.startTerminalRun({
    terminalId,
    run: { scriptName: script.name, projectName, sessionId, startedAt: Date.now() },
  });
  return terminalId;
};
