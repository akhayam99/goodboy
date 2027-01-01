import { useAppStore } from '../../store';
import { focusedShellPanelOf } from '../../store/slices/drawer/focusedShellPanelOf';
import { selectFocusedPlace } from '../navigation/selectFocusedPlace';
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
  const workspaceId = state.currentWorkspaceId;
  const viewId = selectFocusedPlace({ state }) ?? state.currentSessionId;
  if (workspaceId !== null && viewId !== null && isStageFocused({ state })) {
    const isMaximized = state.shellStageMaximized[workspaceId] === viewId;
    state.setStageMaximized({ workspaceId, viewId: isMaximized ? null : viewId });
    return;
  }
  const focused = focusedShellPanelOf({ state });
  if (focused === null) {
    return;
  }
  maximizeShellPanel({ key: focused.kind });
};
