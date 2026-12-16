import type { Session } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
};

export const openSessionsOf = ({ state }: Params): ReadonlyArray<Session> =>
  state.sessions.filter(
    (session) =>
      session.deletedAt == null &&
      session.archivedAt == null &&
      session.workspaceId === state.currentWorkspaceId,
  );
