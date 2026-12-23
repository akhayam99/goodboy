import type { AppStore } from '../../store/store';
import type { ScreenContext } from './plan';

type Params = {
  readonly state: Pick<AppStore, 'currentSessionId' | 'currentWorkspaceId' | 'terminalSelection'>;
};

export const screenOf = ({ state }: Params): ScreenContext => ({
  sessionId: state.currentSessionId,
  terminalTabId: state.terminalSelection?.terminalId ?? null,
  workspaceId: state.currentWorkspaceId,
});
