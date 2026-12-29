import { newestTsOf } from './newestTsOf';
import { teamOwnTsOf } from './teamOwnTsOf';
import type { TeamAgentReplies, TeamThreadMarks, TeamThreadView } from './teamRowTypes';

type Params = {
  readonly thread: TeamThreadView;
  readonly marks: Pick<TeamThreadMarks, 'seen' | 'done'>;
  readonly channelReadTs: string | null;
  readonly startTs: string;
  readonly agentReplies: TeamAgentReplies;
};

type OwnReadParams = {
  readonly lastReadTs: string | null;
  readonly agentReplies: TeamAgentReplies;
};

const NOTHING_READ = '0';

const ownReadOf = ({ lastReadTs, agentReplies }: OwnReadParams): string | null => {
  let ts = lastReadTs;
  while (ts !== null) {
    const write = agentReplies.get(ts);
    if (write === undefined) {
      return ts;
    }
    ts = write.readTs < ts ? write.readTs : null;
  }
  return null;
};

export const teamReadUpToOf = ({
  thread,
  marks,
  channelReadTs,
  startTs,
  agentReplies,
}: Params): string => {
  const channelRead = ownReadOf({ lastReadTs: channelReadTs, agentReplies }) ?? NOTHING_READ;
  return (
    newestTsOf({
      times: [
        ownReadOf({ lastReadTs: thread.lastReadTs, agentReplies }),
        marks.seen?.lastTs,
        marks.done?.lastTs,
        teamOwnTsOf({ thread }),
        channelRead >= thread.threadTs ? thread.threadTs : null,
        startTs,
      ],
    }) ?? NOTHING_READ
  );
};
