import type { SessionId, WorkspaceId } from '@goodboy/types';
import { stageInfosOf } from '../../../store/slices/session-view/stageInfosOf';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
};

export const doneSessionIdsOf = ({ state, workspaceId }: Params): ReadonlyArray<SessionId> => {
  const sessions = state.sessions.filter(
    (session) =>
      session.workspaceId === workspaceId &&
      session.archivedAt == null &&
      session.deletedAt == null,
  );
  const infos = stageInfosOf({ state, sessions });
  return sessions
    .filter((session) => infos[session.id]?.stage === 'done')
    .map((session) => session.id);
};
