import { useAppStore } from '../../store';
import { selectStageSessionIds } from '../../store/slices/shellStage/selectStageSessionIds';
import { focusedShellPanelOf } from '../../store/slices/drawer/focusedShellPanelOf';
import { maximizeShellPanel } from './maximizeShellPanel';
import { restoreShellPanel } from './restoreShellPanel';

type Params = Record<never, never>;

export const toggleMaximizeShellPanel = ({}: Params): void => {
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId;
  const active = document.activeElement;
  const isInCell = active instanceof HTMLElement && active.closest('[data-pane-cell]') !== null;
  if (
    isInCell &&
    workspaceId !== null &&
    state.currentSessionId !== null &&
    selectStageSessionIds({ state }).length > 1
  ) {
    const isMaximized = state.shellStageMaximized[workspaceId] === state.currentSessionId;
    state.setStageMaximized({
      workspaceId,
      sessionId: isMaximized ? null : state.currentSessionId,
    });
    return;
  }
  if (state.maximizedDock != null) {
    restoreShellPanel();
    return;
  }
  const focused = focusedShellPanelOf({ state });
  if (focused === null) {
    return;
  }
  maximizeShellPanel({ key: focused.kind });
};
