import type { TerminalTab, TerminalTabId } from '../../../shared/types/terminal';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly tabId: TerminalTabId;
};

export type NamedTerminalTab = {
  readonly tab: TerminalTab;
  readonly label: string;
};

export const terminalTabOf = ({ state, tabId }: Params): NamedTerminalTab | null => {
  const tab = Object.values(state.terminalTabs)
    .flat()
    .find((candidate) => candidate.id === tabId);
  if (tab === undefined) {
    return null;
  }
  return { tab, label: state.terminalNames[tab.id] ?? tab.title };
};
