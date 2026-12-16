import { useAppStore } from '../../store';
import type { TerminalPanelKey } from '../../store/slices/drawer/state';
import type { TerminalTabId } from '../../shared/types/terminal';
import { openTerminalHere } from './openTerminalHere';

type Params = {
  readonly panelKey: TerminalPanelKey;
};

const SHELL_WAIT_MS = 10_000;

export const openShellInPanel = ({ panelKey }: Params): void => {
  if (panelKey === 'terminal') {
    openTerminalHere();
    return;
  }
  const before = useAppStore.getState();
  const { currentSessionId: sessionId, currentWorkspaceId: workspaceId } = before;
  if (workspaceId === null) {
    return;
  }
  const seen = new Set<TerminalTabId>(
    Object.values(before.terminalTabs)
      .flat()
      .map((tab) => tab.id),
  );
  const stop = useAppStore.subscribe((state) => {
    if (state.currentSessionId !== sessionId || state.currentWorkspaceId !== workspaceId) {
      stop();
      return;
    }
    const fresh = Object.values(state.terminalTabs)
      .flat()
      .find((tab) => !seen.has(tab.id));
    if (fresh === undefined) {
      return;
    }
    stop();
    void state
      .joinTerminalShell({
        workspaceId,
        sessionId,
        shellId: fresh.id,
        panelKey,
        index: Number.MAX_SAFE_INTEGER,
        isUndoable: false,
      })
      .then((isJoined) => {
        if (!isJoined) {
          return;
        }
        useAppStore.getState().selectTerminalPanelShell({ panelKey, shellId: fresh.id });
        useAppStore.getState().focusTerminalPanel({ panelKey });
      });
  });
  window.setTimeout(stop, SHELL_WAIT_MS);
  openTerminalHere();
};
