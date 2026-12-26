import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store';
import { isTreeAtWork } from './isTreeAtWork';
import { liveAgentsOf } from './liveAgentsOf';

type Params = {
  readonly state: Pick<
    AppStore,
    'sessions' | 'sessionPhaseRuns' | 'agentTurnState' | 'autoTreeViews'
  >;
  readonly workspaceId: WorkspaceId | null | undefined;
};

export const liveSessionIdsOf = ({ state, workspaceId }: Params): ReadonlyArray<SessionId> =>
  state.sessions
    .filter((session) => session.workspaceId === workspaceId && session.archivedAt == null)
    .filter(
      ({ id }) =>
        liveAgentsOf({ state, sessionId: id }).length > 0 ||
        (state.autoTreeViews[id] ?? []).some((view) => isTreeAtWork(view)),
    )
    .map(({ id }) => id);
