import { useEffect } from 'react';
import { useIsWindowFocused } from '../../../../shared/hooks/useIsWindowFocused';
import { useAppStore } from '../../../../store';
import { NO_TEAM_ASIDE } from '../../../../store/slices/team/NO_TEAM_ASIDE';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import type { TeamThreadParams } from '../../../../store/slices/team/types';
import { lookNoticeKeyOf } from '../../bug/lookNoticeKeyOf';
import { quietLookNotice } from '../../bug/quietLookNotice';
import { settledAnswersOf } from '../../view/settledAnswersOf';

type Params = TeamThreadParams & {
  readonly isShown: boolean;
};

export const useAnswersSeen = ({ workspaceId, channelId, threadTs, isShown }: Params): void => {
  const isWindowFocused = useIsWindowFocused();
  const isLookedAt = isWindowFocused && isShown;
  const key = teamThreadKeyOf({ workspaceId, channelId, threadTs });
  const turns = useAppStore((state) => state.teamChats[key]);
  const noticeKey = lookNoticeKeyOf({ workspaceId, channelId, threadTs });
  const hasNotice = useAppStore((state) =>
    state.notifications.some((line) => line.coalesceKey === noticeKey && !line.read),
  );

  useEffect(() => {
    if (!isLookedAt || turns === undefined) {
      return;
    }
    const { teamAsides, putTeamAside } = useAppStore.getState();
    const seen = settledAnswersOf({ turns });
    if (seen.join() !== (teamAsides[key] ?? NO_TEAM_ASIDE).seen.join()) {
      putTeamAside({ workspaceId, channelId, threadTs, seen });
    }
  }, [isLookedAt, turns, key, workspaceId, channelId, threadTs]);

  useEffect(() => {
    if (isLookedAt && hasNotice) {
      void quietLookNotice({ workspaceId, channelId, threadTs });
    }
  }, [isLookedAt, hasNotice, workspaceId, channelId, threadTs]);
};
