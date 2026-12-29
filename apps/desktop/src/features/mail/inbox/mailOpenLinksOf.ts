import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: Pick<AppStore, 'sessions' | 'sessionExternalTasks'>;
  readonly workspaceId: WorkspaceId;
};

export const mailOpenLinksOf = ({ state, workspaceId }: Params): ReadonlyArray<string> =>
  state.sessions
    .filter((session) => session.workspaceId === workspaceId && session.archivedAt == null)
    .flatMap((session) =>
      (state.sessionExternalTasks[session.id] ?? []).map(
        (task) => `${session.id}\n${task.identifier}\n${task.url}`,
      ),
    );
