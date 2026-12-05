import type { TerminalTab } from '../../shared/types/terminal';
import { useAppStore } from '../../store';

type Params = {
  readonly tab: TerminalTab;
};

export const showTerminalTab = ({ tab }: Params): void => {
  const state = useAppStore.getState();
  state.setActiveTerminalTab({ owner: tab.owner, tabId: tab.id });
  state.openDrawer({
    kind: 'terminal',
    sessionId: tab.owner.kind === 'session' ? tab.owner.sessionId : null,
    payload: { terminalId: tab.id },
  });
};
