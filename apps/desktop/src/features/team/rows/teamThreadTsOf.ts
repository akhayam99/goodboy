import { isTeamTalkChannel } from './isTeamTalkChannel';
import type { TeamChannel, TeamMessage } from './teamSnapshot';
import { TEAM_TALK } from './TEAM_TALK';

type Params = {
  readonly channel: Pick<TeamChannel, 'kind'>;
  readonly message: Pick<TeamMessage, 'ts' | 'threadTs'>;
};

export const teamThreadTsOf = ({ channel, message: { ts, threadTs } }: Params): string => {
  const isReply = threadTs !== null && threadTs !== ts;
  if (isTeamTalkChannel({ channel }) && !isReply) {
    return TEAM_TALK;
  }
  return threadTs ?? ts;
};
