import type { TeamAgentReplies } from './teamRowTypes';

type Params = {
  readonly lastReadTs: string | null;
  readonly agentReplies: TeamAgentReplies;
};

export const teamOwnReadOf = ({ lastReadTs, agentReplies }: Params): string | null => {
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
