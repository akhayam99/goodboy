import type { SessionId, TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { slackThreadExternalId } from '../../../integrations/slack/threadFormulas';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
};

export const useThreadSessions = ({ workspaceId, thread }: Params): ReadonlyArray<SessionId> => {
  const externalId = slackThreadExternalId(thread);
  return useAppStore(
    useShallow((state) =>
      state.sessions
        .filter(
          (session) =>
            session.workspaceId === workspaceId &&
            (state.sessionExternalTasks[session.id] ?? []).some(
              (task) => task.provider === 'slack' && task.externalId === externalId,
            ),
        )
        .map((session) => session.id),
    ),
  );
};
