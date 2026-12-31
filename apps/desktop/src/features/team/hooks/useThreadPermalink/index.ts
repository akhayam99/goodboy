import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useKeyedRead } from '../../../../shared/hooks/useKeyedRead';
import { slackGetPermalink } from '../../../integrations/slack/client';
import type { TeamThreadMessage } from '../../rows/teamRowTypes';
import { TEAM_TALK } from '../../rows/TEAM_TALK';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly messages: ReadonlyArray<TeamThreadMessage>;
};

export const useThreadPermalink = ({
  workspaceId,
  thread: { channelId, threadTs },
  messages,
}: Params): ReturnType<typeof useKeyedRead<string>> => {
  const messageTs = threadTs === TEAM_TALK ? (messages.at(-1)?.ts ?? '') : threadTs;
  return useKeyedRead({
    key: [workspaceId, channelId, messageTs].join('|'),
    run: () => slackGetPermalink({ workspaceId, channelId, messageTs }),
  });
};
