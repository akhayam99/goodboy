import type { TeamReach } from './teamSnapshot';

type Params = {
  readonly snapshot: TeamReach;
};

export const teamReachOf = ({
  snapshot: { rights, keyTurn, myGroupIds, talksRead },
}: Params): TeamReach => ({ rights, keyTurn, myGroupIds, talksRead });
