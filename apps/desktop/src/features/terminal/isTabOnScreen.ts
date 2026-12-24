import type { TerminalTabId } from '../../shared/types/terminal';
import type { AppStore } from '../../store/store';
import { frontTerminalOf } from './frontTerminalOf';

type Params = {
  readonly state: AppStore;
  readonly tabId: TerminalTabId;
};

export const isTabOnScreen = ({ state, tabId }: Params): boolean => {
  const front = frontTerminalOf({ state, workspaceId: state.currentWorkspaceId });
  return front !== null && front.isOnScreen && front.tab.id === tabId;
};
