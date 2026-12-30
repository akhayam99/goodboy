import { isTeamTalkChannel } from './isTeamTalkChannel';
import { teamAgeOf } from './teamAgeOf';
import { TEAM_DAYS } from './TEAM_DAYS';
import type { TeamChannel } from './teamSnapshot';

type Params = {
  readonly channel: Pick<TeamChannel, 'kind' | 'createdTs'>;
  readonly now: number;
};

export const isTeamTalkYoung = ({ channel, now }: Params): boolean =>
  isTeamTalkChannel({ channel }) &&
  channel.createdTs !== null &&
  teamAgeOf({ ts: channel.createdTs, now }) < TEAM_DAYS.youngForMs;
