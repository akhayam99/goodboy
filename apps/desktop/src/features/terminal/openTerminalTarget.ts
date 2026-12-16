import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';
import {
  sessionTerminalOwner,
  workspaceTerminalOwner,
} from '../../store/slices/terminal/terminalOwner';
import { openSessionTerminal } from './openSessionTerminal';
import { openWorkspaceTerminalAt } from './openWorkspaceTerminalAt';
import type { TerminalTarget } from './terminalTargets';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly focusSessionId: SessionId | null;
  readonly target: TerminalTarget;
};

export const openTerminalTarget = ({ workspaceId, focusSessionId, target }: Params): void => {
  const state = useAppStore.getState();
  const dockSessionId = focusSessionId ?? (target.kind === 'session' ? target.sessionId : null);
  if (dockSessionId === null) {
    openWorkspaceTerminalAt({ state, workspaceId, cwd: target.path, isFresh: false });
    return;
  }
  openSessionTerminal({
    state,
    sessionId: dockSessionId,
    cwd: target.path,
    owner:
      target.kind === 'workspace'
        ? workspaceTerminalOwner({ workspaceId })
        : sessionTerminalOwner({ sessionId: target.sessionId }),
  });
};
