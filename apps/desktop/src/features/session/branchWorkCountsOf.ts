import type { BranchWorkCounts } from '../branch/branchTabFactsOf';
import { branchGroupShownCountOf, type BranchGroup } from './branchGroupsOf';

type Params = {
  readonly runs: BranchGroup | null;
};

export const branchWorkCountsOf = ({ runs }: Params): BranchWorkCounts => ({
  runs: runs === null ? 0 : branchGroupShownCountOf({ group: runs }),
  runsNeedYou: runs === null ? 0 : runs.counts.needsYou,
  running: runs === null ? 0 : runs.counts.running,
});
