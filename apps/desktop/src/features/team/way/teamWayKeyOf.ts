import type { TeamPerson } from '@goodboy/types';
import { TEAM_WAY_KEY } from './TEAM_WAY_KEY';

type Params = {
  readonly person: Pick<TeamPerson, 'teamId' | 'userId'>;
};

export const teamWayKeyOf = ({ person: { teamId, userId } }: Params): string =>
  `${TEAM_WAY_KEY}${teamId}:${userId}`;
