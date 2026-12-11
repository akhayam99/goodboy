import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { workspaceTerminalOwner } from '../../store/slices/terminal/terminalOwner';
import type { RunnableScript } from '../scripts/buildSessionScripts';
import { scriptCommandOf } from './scriptCommandOf';

type Params = {
  readonly state: Pick<AppStore, 'addTerminalTab' | 'openDrawer' | 'setTerminalPrefill'>;
  readonly workspaceId: WorkspaceId;
  readonly cwd: string;
  readonly script: Pick<RunnableScript, 'invocation' | 'relDir'>;
};

export const startWorkspaceScriptRun = ({ state, workspaceId, cwd, script }: Params): string => {
  const owner = workspaceTerminalOwner({ workspaceId });
  const tabId = state.addTerminalTab({ owner, cwd });
  state.setTerminalPrefill({ owner, tabId, prefill: scriptCommandOf({ script }) });
  state.openDrawer({ kind: 'terminal', sessionId: null, payload: { terminalId: tabId } });
  return tabId;
};
