import type { WorktreeStatus } from '@goodboy/types';
import { branchPushFactsOf } from '../../../../shared/lib/branchPushState';
import { changedCount, unmergedCount } from '../../../../shared/lib/gitStatus';
import { countNoun } from '../../../../shared/utils/countNoun';

type Params = {
  readonly status: WorktreeStatus | undefined;
};

export type DockChangeKind = 'conflicts' | 'files' | 'commits';

export type DockChanges = {
  readonly kind: DockChangeKind;
  readonly count: number;
  readonly sentence: string;
};

export const dockChangesOf = ({ status }: Params): DockChanges | null => {
  if (status === undefined) {
    return null;
  }
  const unmerged = unmergedCount({ workingTree: status.workingTree }) ?? 0;
  if (unmerged > 0) {
    return {
      kind: 'conflicts',
      count: unmerged,
      sentence: countNoun({ count: unmerged, one: 'conflict' }),
    };
  }
  const changed = changedCount({ workingTree: status.workingTree }) ?? 0;
  if (changed > 0) {
    return {
      kind: 'files',
      count: changed,
      sentence: `${countNoun({ count: changed, one: 'file' })} changed`,
    };
  }
  const unpushed = branchPushFactsOf({ status }).toPush;
  return unpushed > 0
    ? {
        kind: 'commits',
        count: unpushed,
        sentence: countNoun({ count: unpushed, one: 'commit' }),
      }
    : null;
};
