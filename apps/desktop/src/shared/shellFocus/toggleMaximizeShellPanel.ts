import { useAppStore } from '../../store';
import { focusedShellPanelOf } from '../../store/slices/drawer/focusedShellPanelOf';
import { isStageFocused } from './isStageFocused';
import { maximizeShellPanel } from './maximizeShellPanel';
import { restoreShellPanel } from './restoreShellPanel';

type Params = Record<never, never>;

export const toggleMaximizeShellPanel = ({}: Params): void => {
  const state = useAppStore.getState();
  if (state.maximizedDock != null) {
    restoreShellPanel();
    return;
  }
  const { currentWorkspaceId: workspaceId, currentSessionId } = state;
  if (workspaceId !== null && currentSessionId !== null && isStageFocused({ state })) {
    const isMaximized = state.shellStageMaximized[workspaceId] === currentSessionId;
    state.setStageMaximized({ workspaceId, sessionId: isMaximized ? null : currentSessionId });
    return;
  }
  const focused = focusedShellPanelOf({ state });
  if (focused === null) {
    return;
  }
  maximizeShellPanel({ key: focused.kind });
};
