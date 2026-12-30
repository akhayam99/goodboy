import type { TeamThreadKey } from '@goodboy/types';
import { useContext } from 'react';
import { useAppStore } from '../../../../store';
import { NO_TEAM_ASIDE } from '../../../../store/slices/team/NO_TEAM_ASIDE';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { teamAnswerMarkOf, type TeamAnswerMark } from '../../view/teamAnswerMarkOf';
import { TeamWorkspaceContext } from '../../view/teamWorkspaceContext';

export const useTeamAnswerMark = ({
  channelId,
  threadTs,
}: TeamThreadKey): TeamAnswerMark | null => {
  const workspaceId = useContext(TeamWorkspaceContext);
  return useAppStore((state) => {
    if (workspaceId === null) {
      return null;
    }
    const key = teamThreadKeyOf({ workspaceId, channelId, threadTs });
    return teamAnswerMarkOf({
      turns: state.teamChats[key] ?? [],
      seen: (state.teamAsides[key] ?? NO_TEAM_ASIDE).seen,
    });
  });
};
