import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useEffect } from 'react';
import { useAppStore } from '../../../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey | null;
};

export const useTeamOnScreen = ({ workspaceId, thread }: Params): void => {
  const channelId = thread?.channelId ?? null;
  const threadTs = thread?.threadTs ?? null;

  useEffect(() => {
    const { noteTeamOnScreen } = useAppStore.getState();
    const shown = channelId === null || threadTs === null ? null : { channelId, threadTs };
    noteTeamOnScreen({ workspaceId, thread: shown });
    return () => noteTeamOnScreen({ workspaceId, thread: null });
  }, [workspaceId, channelId, threadTs]);
};
