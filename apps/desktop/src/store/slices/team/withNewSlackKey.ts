import type { WorkspaceId } from '@goodboy/types';
import type { TeamState } from './state';
import { withoutKeyRefusals } from './withoutKeyRefusals';

type Written = Pick<TeamState, 'teamFeeds' | 'teamReplies'>;

type Params = {
  readonly state: Written;
  readonly workspaceId: WorkspaceId;
};

export const withNewSlackKey = ({
  state: { teamFeeds, teamReplies },
  workspaceId,
}: Params): Partial<Written> => {
  const replies = { teamReplies: withoutKeyRefusals({ teamReplies, workspaceId }) };
  const feed = teamFeeds[workspaceId];
  if (feed === undefined) {
    return replies;
  }
  const rights = { ...feed.reach.rights, canReply: null, canReact: null };
  return {
    ...replies,
    teamFeeds: { ...teamFeeds, [workspaceId]: { ...feed, reach: { ...feed.reach, rights } } },
  };
};
