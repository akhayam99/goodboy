import { newestMessageOf } from './newestMessageOf';
import { newestTsOf } from './newestTsOf';
import { teamAgeOf } from './teamAgeOf';
import { TEAM_DAYS } from './TEAM_DAYS';
import type { TeamThreadView } from './teamRowTypes';

type Params = {
  readonly thread: TeamThreadView;
  readonly readUpToTs: string;
  readonly now: number;
};

export const isTeamRowNew = ({ thread, readUpToTs, now }: Params): boolean => {
  const others = newestMessageOf({
    thread,
    isWanted: ({ message }) => message.author === 'person' || message.author === 'robot',
  });
  const newestTs = newestTsOf({ times: [others?.ts, thread.unreadReplyTs] });
  return (
    newestTs !== null &&
    newestTs > readUpToTs &&
    teamAgeOf({ ts: newestTs, now }) < TEAM_DAYS.forgottenAfterMs
  );
};
