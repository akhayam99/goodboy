import type { AppStore } from '../../store/store';
import { homeDeck } from '../home/voice/homeDeck';
import { frontTerminalOf } from '../terminal/frontTerminalOf';
import { askKeyOnScreenOf } from './askKeyOnScreenOf';
import type { ScreenContext } from './plan';

type Params = {
  readonly state: AppStore;
};

export const screenOf = ({ state }: Params): ScreenContext => ({
  sessionId: state.currentSessionId ?? homeDeck.card({ state })?.sessionId ?? null,
  terminalTabId: frontTerminalOf({ state, workspaceId: state.currentWorkspaceId })?.tab.id ?? null,
  workspaceId: state.currentWorkspaceId,
  askKey: askKeyOnScreenOf({ state }),
});
