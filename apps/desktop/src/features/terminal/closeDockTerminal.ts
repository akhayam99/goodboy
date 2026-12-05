import type { TerminalTab } from '../../shared/types/terminal';
import { useAppStore } from '../../store';
import type { DockTerminal } from './dockTerminalsOf';
import { forgetTerminalCommand } from './commandTracker';
import { hideTerminalDock } from './hideTerminalDock';
import { showTerminalTab } from './showTerminalTab';

type Params = {
  readonly tab: TerminalTab;
  readonly terminals: ReadonlyArray<DockTerminal>;
  readonly selectedId: string | null;
};

export const closeDockTerminal = ({ tab, terminals, selectedId }: Params): void => {
  const state = useAppStore.getState();
  forgetTerminalCommand({ terminalId: tab.id });
  state.closeTerminalTab({ owner: tab.owner, tabId: tab.id });
  const siblings = terminals.filter((candidate) => candidate.tab.id !== tab.id);
  if (tab.id !== selectedId) {
    return;
  }
  const index = terminals.findIndex((candidate) => candidate.tab.id === tab.id);
  const next = siblings[index - 1] ?? siblings[0];
  if (next !== undefined) {
    showTerminalTab({ tab: next.tab });
    return;
  }
  hideTerminalDock();
};
