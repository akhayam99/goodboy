import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { selectStageSessionIds } from './selectStageSessionIds';

type Params = {
  readonly state: Pick<AppState, 'shellStage' | 'currentWorkspaceId' | 'currentSessionId'>;
  readonly sessionId: SessionId;
};

export const selectIsSessionShown = ({ state, sessionId }: Params): boolean =>
  state.currentSessionId === sessionId || selectStageSessionIds({ state }).includes(sessionId);
