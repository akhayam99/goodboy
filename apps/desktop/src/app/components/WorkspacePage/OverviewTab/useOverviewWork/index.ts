import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { PullRequestState, SessionProjectMount, WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore, useSessions } from '../../../../../store';
import { sessionPullRequestOf } from '../../../../../store/slices/review-source/sessionPullRequestOf';
import { stageInfosOf } from '../../../../../store/slices/session-view/stageInfosOf';
import { overviewWorkOf, type OverviewWork } from '../overviewWorkOf';

type Params = {
  readonly workspaceId: WorkspaceId;
};

const NO_MOUNTS = EMPTY_ARRAY as ReadonlyArray<SessionProjectMount>;

export const useOverviewWork = ({ workspaceId }: Params): OverviewWork => {
  const allSessions = useSessions();
  const sessions = useMemo(
    () => allSessions.filter((session) => session.workspaceId === workspaceId),
    [allSessions, workspaceId],
  );
  const infos = useAppStore((state) => stageInfosOf({ state, sessions }));
  const requests = useAppStore(
    useShallow((state): ReadonlyArray<PullRequestState | null> =>
      sessions.map((session) => sessionPullRequestOf({ state, sessionId: session.id })),
    ),
  );
  const mounts = useAppStore(
    useShallow((state) =>
      sessions.map((session) => state.sessionProjectMounts[session.id] ?? NO_MOUNTS),
    ),
  );
  return useMemo(
    () => overviewWorkOf({ sessions, infos, requests, mounts }),
    [sessions, infos, requests, mounts],
  );
};
