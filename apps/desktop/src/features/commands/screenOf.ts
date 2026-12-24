import type { AppStore } from '../../store/store';
import { frontTerminalOf } from '../terminal/frontTerminalOf';
import type { ScreenContext } from './plan';

type Params = {
  readonly state: AppStore;
};

export const screenOf = ({ state }: Params): ScreenContext => ({
  sessionId: state.currentSessionId,
  terminalTabId: frontTerminalOf({ state, workspaceId: state.currentWorkspaceId })?.tab.id ?? null,
  workspaceId: state.currentWorkspaceId,
});
