import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { AppState } from '../../types';
import { lastTurnBySessionOf } from './lastTurnBySessionOf';
import { sessionOrderOf } from './sessionOrderOf';
import { stageInfosOf } from './stageInfosOf';

type Params = {
  readonly state: AppState;
  readonly workspaceId: WorkspaceId;
};

export const sessionOrderFromStore = ({ state, workspaceId }: Params): ReadonlyArray<SessionId> =>
  sessionOrderOf({
    sessions: state.sessions,
    pinnedIds: (state.sessionPins[workspaceId] ?? []).map((pin) => pin.id),
    infos: stageInfosOf({ state, sessions: state.sessions }),
    lastTurnBySession: lastTurnBySessionOf({ state, sessions: state.sessions }),
  }).order;
