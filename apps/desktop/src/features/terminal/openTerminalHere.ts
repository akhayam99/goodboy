import { CHECK_STATE } from '../../store/slices/notifications/errorRecovery';
import { useAppStore } from '../../store';
import { openSessionShell } from './openSessionShell';
import { openWorkspaceTerminal } from './openWorkspaceTerminal';

export const openTerminalHere = (): void => {
  const state = useAppStore.getState();
  const { currentSessionId: sessionId, currentWorkspaceId: workspaceId } = state;
  if (sessionId !== null) {
    openSessionShell({ sessionId, isFresh: true });
    return;
  }
  if (workspaceId === null) {
    return;
  }
  void openWorkspaceTerminal({ workspaceId, isFresh: true }).catch((error: unknown) =>
    state.reportError({ recovery: CHECK_STATE, title: "Couldn't open the terminal", error }),
  );
};
