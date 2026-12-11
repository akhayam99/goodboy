import type { MountId, SessionId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import type { RunnableScript } from '../scripts/buildSessionScripts';
import { typedCommandTrackerOf } from '../suggestions';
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
    | 'recordTerminalScriptRun'
    | 'reportError'
  >;
  readonly sessionId: SessionId;
  readonly cwd: string;
  readonly script: Pick<RunnableScript, 'key' | 'name' | 'invocation' | 'relDir'>;
  readonly mountId: MountId;
  readonly projectName: string;
};

export const startScriptRun = ({
  state,
  sessionId,
  cwd,
  script,
  mountId,
  projectName,
}: Params): string => {
  const command = scriptCommandOf({ script });
  const terminalId = openSessionTerminal({ state, sessionId, cwd, prefill: command });
  state.startTerminalRun({
    terminalId,
    run: { scriptName: script.name, projectName, sessionId, startedAt: Date.now() },
  });
  typedCommandTrackerOf({
    record: state.recordTerminalScriptRun,
    reportError: state.reportError,
  })({
    sessionId,
    terminalId,
    scriptId: script.key,
    name: script.name,
    command: command.trim(),
    mountId,
  });
  return terminalId;
};
