import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import type { StageAddress } from './stageAddress';
import { selectStageSessionIds } from './selectStageSessionIds';

type Params = {
  readonly state: Omit<StageAddress, 'drawerGrid'> & Pick<AppState, 'shellStageMaximized'>;
  readonly sessionId: SessionId;
};

export const selectIsSessionShown = ({ state, sessionId }: Params): boolean => {
  if (state.currentSessionId === sessionId) {
    return true;
  }
  const maximized =
    state.currentWorkspaceId === null
      ? null
      : (state.shellStageMaximized[state.currentWorkspaceId] ?? null);
  if (maximized !== null) {
    return false;
  }
  return selectStageSessionIds({ state }).includes(sessionId);
};
