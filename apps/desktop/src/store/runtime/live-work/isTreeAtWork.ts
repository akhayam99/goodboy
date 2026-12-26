import type { AutoDelegation, AutoTree } from '@goodboy/db';

type Params = {
  readonly tree: Pick<AutoTree, 'phase' | 'stopState' | 'activeRunId'>;
  readonly delegations: ReadonlyArray<Pick<AutoDelegation, 'state'>>;
};

const ENDED_PHASES: ReadonlySet<AutoTree['phase']> = new Set(['stopped', 'finished']);
const LEAD_NEXT_PHASES: ReadonlySet<AutoTree['phase']> = new Set([
  'deciding',
  'delegating',
  'merging',
]);
const WORKING_STATES: ReadonlySet<AutoDelegation['state']> = new Set([
  'accepted',
  'starting',
  'running',
]);

export const isTreeAtWork = ({ tree, delegations }: Params): boolean => {
  if (ENDED_PHASES.has(tree.phase)) {
    return false;
  }
  return (
    tree.stopState !== 'none' ||
    tree.activeRunId !== null ||
    LEAD_NEXT_PHASES.has(tree.phase) ||
    delegations.some((delegation) => WORKING_STATES.has(delegation.state))
  );
};
