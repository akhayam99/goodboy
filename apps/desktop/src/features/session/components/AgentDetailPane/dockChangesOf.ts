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
  const ahead = distanceAhead({ distance: status.mainDistance }) ?? 0;
  return ahead > 0 ? { sentence: pluralize(ahead, 'commit'), hasConflicts: false } : null;
};
