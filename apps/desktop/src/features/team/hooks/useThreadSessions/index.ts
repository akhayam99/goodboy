import type { SessionId, TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { slackThreadExternalId } from '../../../integrations/slack/threadFormulas';
import { TEAM_TALK } from '../../rows/TEAM_TALK';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
};

const MAX_OF_TALK = 3;

export const useThreadSessions = ({ workspaceId, thread }: Params): ReadonlyArray<SessionId> => {
  const externalId = slackThreadExternalId(thread);
  const isTalk = thread.threadTs === TEAM_TALK;
  return useAppStore(
    useShallow((state) => {
      const linked = state.sessions.filter(
        (session) =>
          session.workspaceId === workspaceId &&
          (state.sessionExternalTasks[session.id] ?? []).some(
            (task) => task.provider === 'slack' && task.externalId === externalId,
          ),
      );
      const shown = isTalk
        ? [...linked]
            .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
            .slice(0, MAX_OF_TALK)
        : linked;
      return shown.map((session) => session.id);
    }),
  );
};
