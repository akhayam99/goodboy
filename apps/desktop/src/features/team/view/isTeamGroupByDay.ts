import type { TeamGroupKey } from './teamGroupTypes';

type Params = {
  readonly group: TeamGroupKey;
};

export const isTeamGroupByDay = ({ group }: Params): boolean =>
  group !== 'forYou' && group !== 'later';
