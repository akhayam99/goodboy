import type { TerminalTab } from '../../shared/types/terminal';
import { useAppStore } from '../../store';
import { EMPTY_DRAWER_GRID } from '../../store/slices/drawer/state';
import { terminalPanelKeyOf } from '../../store/slices/drawer/terminalPanels/terminalPanelKeyOf';

type Params = {
  readonly tab: TerminalTab;
};

export const showTerminalTab = ({ tab }: Params): void => {
  const state = useAppStore.getState();
  state.setActiveTerminalTab({ owner: tab.owner, tabId: tab.id });
  const panelKey = terminalPanelKeyOf({
    grid: state.drawerGrid ?? EMPTY_DRAWER_GRID,
    shellId: tab.id,
  });
  if (panelKey !== null && panelKey !== 'terminal') {
    state.selectTerminalPanelShell({ panelKey, shellId: tab.id });
    state.focusTerminalPanel({ panelKey });
    return;
  }
  state.openDrawer({
    kind: 'terminal',
    sessionId: tab.owner.kind === 'session' ? tab.owner.sessionId : null,
    payload: { terminalId: tab.id },
  });
  if (panelKey === 'terminal') {
    state.focusTerminalPanel({ panelKey });
  }
};
