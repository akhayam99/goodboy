import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { selectIsGridShown } from './selectIsGridShown';
import { selectStageSessionIds } from './selectStageSessionIds';

type Params = {
  readonly state: Pick<
    AppState,
    'shellStage' | 'currentWorkspaceId' | 'currentSessionId' | 'drawerGrid' | 'appStudio'
  >;
  readonly sessionId: SessionId;
};

export const selectIsInSplit = ({ state, sessionId }: Params): boolean =>
  selectIsGridShown({ state }) && selectStageSessionIds({ state }).includes(sessionId);
