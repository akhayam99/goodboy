import type { TeamReach } from './teamSnapshot';

type Params = {
  readonly snapshot: TeamReach;
};

export const teamReachOf = ({
  snapshot: { rights, myGroupIds, talksRead },
}: Params): TeamReach => ({ rights, myGroupIds, talksRead });
