import { useAppStore } from '../../store';
import { focusedShellPanelOf } from '../../store/slices/drawer/focusedShellPanelOf';
import { maximizeShellPanel } from './maximizeShellPanel';
import { restoreShellPanel } from './restoreShellPanel';

type Params = Record<never, never>;

export const toggleMaximizeShellPanel = ({}: Params): void => {
  const state = useAppStore.getState();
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
