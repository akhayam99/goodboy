import { newestTsOf } from './newestTsOf';
import { teamOwnReadOf } from './teamOwnReadOf';
import { teamOwnTsOf } from './teamOwnTsOf';
import type { TeamAgentReplies, TeamThreadMarks, TeamThreadView } from './teamRowTypes';

type Params = {
  readonly thread: TeamThreadView;
  readonly marks: Pick<TeamThreadMarks, 'seen' | 'done'>;
  readonly channelReadTs: string | null;
  readonly startTs: string;
  readonly agentReplies: TeamAgentReplies;
};

const NOTHING_READ = '0';

export const teamReadUpToOf = ({
  thread,
  marks,
  channelReadTs,
  startTs,
  agentReplies,
}: Params): string => {
  const channelRead = teamOwnReadOf({ lastReadTs: channelReadTs, agentReplies }) ?? NOTHING_READ;
  return (
    newestTsOf({
      times: [
        teamOwnReadOf({ lastReadTs: thread.lastReadTs, agentReplies }),
        marks.seen?.lastTs,
        marks.done?.lastTs,
        teamOwnTsOf({ thread }),
        channelRead >= thread.threadTs ? thread.threadTs : null,
        startTs,
      ],
    }) ?? NOTHING_READ
  );
};
