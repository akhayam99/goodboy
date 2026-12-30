import type { TeamFeed } from '../../../store/slices/team/state';
import { teamAgentRepliesOf } from '../rows/teamAgentRepliesOf';
import type { TeamThreadView } from '../rows/teamRowTypes';
import type { TeamChannel, TeamMessage } from '../rows/teamSnapshot';
import { teamThreadsOf } from '../rows/teamThreadsOf';

type Params = {
  readonly feed: Pick<TeamFeed, 'person' | 'agentWrites'>;
  readonly channel: TeamChannel;
  readonly threadTs: string;
  readonly messages: ReadonlyArray<TeamMessage>;
};

export const openThreadViewOf = ({
  feed,
  channel,
  threadTs,
  messages,
}: Params): TeamThreadView | null => {
  const own: TeamChannel = {
    ...channel,
    messages: [],
    threads: [{ threadTs, lastReadTs: null, readToTs: null, messages }],
  };
  const { userId } = feed.person;
  const writes = feed.agentWrites;
  const agentReplies = teamAgentRepliesOf({ channel: own, userId, writes });
  return teamThreadsOf({ channel: own, userId, writes, agentReplies })[0] ?? null;
};
