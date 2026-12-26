import type { WorktreeStatus } from '@goodboy/types';
import { changedCount } from '../../shared/lib/gitStatus';

type Params = {
  readonly status: WorktreeStatus | null;
  readonly isFolderBusy: boolean;
};

export const uncommittedCountOf = ({ status, isFolderBusy }: Params): number =>
  status === null || status.branch === null || status.inProgress !== null || isFolderBusy
    ? 0
    : (changedCount({ workingTree: status.workingTree }) ?? 0);
