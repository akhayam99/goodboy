import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { selectStageSessionIds } from './selectStageSessionIds';

type Params = {
  readonly state: Pick<AppState, 'shellStage' | 'currentWorkspaceId' | 'currentSessionId'>;
  readonly sessionId: SessionId;
};

export const selectIsInSplit = ({ state, sessionId }: Params): boolean => {
  const ids = selectStageSessionIds({ state });
  return ids.length > 1 && ids.includes(sessionId);
};
