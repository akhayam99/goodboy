import type { AutoDelegation, AutoTree } from '@goodboy/db';
import { textFieldOf } from '../../../shared/utils/textFieldOf';

export type LeadHoldTree = Readonly<{
  tree: Pick<AutoTree, 'phase' | 'stopState' | 'generation' | 'activeRunId'>;
  rootMountId: string | null | undefined;
  delegations: ReadonlyArray<Pick<AutoDelegation, 'generation' | 'target' | 'state' | 'settledAt'>>;
}>;

export type LeadHeldMounts = ReadonlySet<string> | 'all';

type Params = {
  readonly trees: ReadonlyArray<LeadHoldTree>;
  readonly isByHand: boolean;
};

const ENDED_TREE_PHASES: ReadonlyArray<string> = [
  'answering',
  'done',
  'finished',
  'stopping',
  'stopped',
];

const WORKING_STATES: ReadonlyArray<string> = ['starting', 'running'];

export const leadHeldMountIdsOf = ({ trees, isByHand }: Params): LeadHeldMounts => {
  const held = new Set<string>();
  for (const { tree, rootMountId, delegations } of trees) {
    const isWaiting = tree.phase === 'blocked' && tree.activeRunId === null;
    const isLive =
      tree.stopState === 'none' &&
      !ENDED_TREE_PHASES.includes(tree.phase) &&
      !(isByHand && isWaiting);
    if (isLive && rootMountId === undefined) {
      return 'all';
    }
    if (isLive && rootMountId != null) {
      held.add(rootMountId);
    }
    for (const delegation of delegations) {
      const mountId = textFieldOf({ source: delegation.target, key: 'mountId' });
      const isWorking = WORKING_STATES.includes(delegation.state) && delegation.settledAt === null;
      const isHeldByLead = isLive && delegation.generation === tree.generation;
      if (mountId !== null && (isWorking || isHeldByLead)) {
        held.add(mountId);
      }
    }
  }
  return held;
};
