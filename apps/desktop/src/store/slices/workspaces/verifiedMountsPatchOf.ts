import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../types';
import * as mountHistory from '../project-mounts/workRecord/loadWorkspaceMountHistory';
import { sessionAfterHydration } from './sessionAfterHydration';
import type { MountRecords, SessionMountHydration } from './sessionMountHydration';
import { writeHydration } from './writeHydration';

type Params = {
  readonly state: AppState;
  readonly patchBySession: ReadonlyMap<SessionId, SessionMountHydration>;
};

export const verifiedMountsPatchOf = ({ state, patchBySession }: Params): Partial<AppState> => {
  const records: MountRecords = {
    sessionWorktrees: { ...state.sessionWorktrees },
    sessionWorktreeRecords: { ...state.sessionWorktreeRecords },
    sessionProjectMounts: { ...state.sessionProjectMounts },
    sessionActiveProject: { ...state.sessionActiveProject },
    sessionActiveMount: { ...state.sessionActiveMount },
    sessionBranches: { ...state.sessionBranches },
  };
  for (const [sessionId, hydration] of patchBySession) {
    writeHydration({ records, sessionId, hydration });
  }
  return {
    ...records,
    sessionMounts: mountHistory.reseededMountsOf({
      state,
      mounts: records.sessionProjectMounts,
      sessionIds: [...patchBySession.keys()],
    }),
    sessions: state.sessions.map((session) => {
      const hydration = patchBySession.get(session.id);
      return hydration === undefined ? session : sessionAfterHydration({ session, hydration });
    }),
  };
};
