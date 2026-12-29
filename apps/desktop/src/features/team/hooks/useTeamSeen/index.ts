import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useEffect } from 'react';
import { useIsWindowFocused } from '../../../../shared/hooks/useIsWindowFocused';
import { useAppStore } from '../../../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly shownTs: string | null;
};

export const useTeamSeen = ({
  workspaceId,
  thread: { channelId, threadTs },
  shownTs,
}: Params): void => {
  const isLookedAt = useIsWindowFocused();
  const seeTeamRow = useAppStore((state) => state.seeTeamRow);

  useEffect(() => {
    if (shownTs !== null && isLookedAt) {
      void seeTeamRow({ workspaceId, channelId, threadTs, lastTs: shownTs });
    }
  }, [seeTeamRow, workspaceId, channelId, threadTs, shownTs, isLookedAt]);
};
