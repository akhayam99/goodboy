import type { Session, WorkspaceId } from '@goodboy/types';
import type { AppState } from '../../store/types';

type Params = {
  readonly state: Pick<AppState, 'sessions' | 'currentWorkspaceId'>;
};

const memo = new WeakMap<ReadonlyArray<Session>, Map<WorkspaceId, ReadonlyArray<Session>>>();

export const onScreenSessionsOf = ({
  state: { sessions, currentWorkspaceId },
}: Params): ReadonlyArray<Session> => {
  if (currentWorkspaceId === null) {
    return sessions;
  }
  const known = memo.get(sessions)?.get(currentWorkspaceId);
  if (known !== undefined) {
    return known;
  }
  const kept = sessions.filter((session) => session.workspaceId === currentWorkspaceId);
  const picked = kept.length === sessions.length ? sessions : kept;
  const byWorkspace = memo.get(sessions) ?? new Map<WorkspaceId, ReadonlyArray<Session>>();
  byWorkspace.set(currentWorkspaceId, picked);
  memo.set(sessions, byWorkspace);
  return picked;
};
