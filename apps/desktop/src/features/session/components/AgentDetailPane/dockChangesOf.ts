import type { WorktreeStatus } from '@goodboy/types';
import { changedCount, distanceAhead, unmergedCount } from '../../../../shared/lib/gitStatus';
import { pluralize } from '../../../../shared/utils/pluralize';

type Params = {
  readonly status: WorktreeStatus | undefined;
};

export type DockChanges = {
  readonly sentence: string;
  readonly hasConflicts: boolean;
};

type UnpushedParams = {
  readonly status: WorktreeStatus;
};

const unpushedCount = ({ status }: UnpushedParams): number => {
  const { upstreamDistance } = status;
  if (upstreamDistance.kind === 'known') {
    return upstreamDistance.ahead;
  }
  if (upstreamDistance.reason === 'no-upstream') {
    return distanceAhead({ distance: status.mainDistance }) ?? 0;
  }
  return 0;
};

export const dockChangesOf = ({ status }: Params): DockChanges | null => {
  if (status === undefined) {
    return null;
  }
  const unmerged = unmergedCount({ workingTree: status.workingTree }) ?? 0;
  if (unmerged > 0) {
    return { sentence: pluralize(unmerged, 'conflict'), hasConflicts: true };
  }
  const changed = changedCount({ workingTree: status.workingTree }) ?? 0;
  if (changed > 0) {
    return { sentence: `${pluralize(changed, 'file')} changed`, hasConflicts: false };
  }
  const unpushed = unpushedCount({ status });
  return unpushed > 0 ? { sentence: pluralize(unpushed, 'commit'), hasConflicts: false } : null;
};
