import { dismissTopEscapeLayer } from '@goodboy/ui';
import { isOverlayOpen } from '../../../shared/keyboard/isOverlayOpen';
import { closeSessionCell } from '../../../shared/navigation/closeSessionCell';
import { selectStageSessionIds } from '../../../store/slices/shellStage/selectStageSessionIds';
import { useAppStore } from '../../../store';
import { selectDrawerPanel } from '../../../store/slices/drawer/selectDrawerPanel';
import { focusedShellPanelOf } from '../../../store/slices/drawer/focusedShellPanelOf';

type Params = Record<never, never>;

export const closeSlot = ({}: Params): void => {
  if (isOverlayOpen({})) {
    dismissTopEscapeLayer();
    return;
  }
  const state = useAppStore.getState();
  const active = document.activeElement;
  const isInCell = active instanceof HTMLElement && active.closest('[data-pane-cell]') !== null;
  if (isInCell && state.currentSessionId !== null && selectStageSessionIds({ state }).length > 1) {
    closeSessionCell({ sessionId: state.currentSessionId });
    return;
  }
  const focused = focusedShellPanelOf({ state });
  if (focused !== null) {
    state.closeDrawerEntry({ entry: focused });
    return;
  }
  const drawer = selectDrawerPanel(state);
  if (drawer === null) {
    return;
  }
  state.closeDrawer();
};
