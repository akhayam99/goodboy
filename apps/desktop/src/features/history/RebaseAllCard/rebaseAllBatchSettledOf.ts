import type { MountId, WorktreeStatus } from '@goodboy/types';
import type { RebaseAllRun } from '../../../store/slices/rebaseAll/types';
import { isRebaseStopSettled } from '../isRebaseStopSettled';

type MountParams = {
  readonly mountId: MountId;
};

type Params = {
  readonly run: RebaseAllRun | null;
  readonly statusOf: (params: MountParams) => WorktreeStatus | null;
};

type SettledParams = {
  readonly status: WorktreeStatus | undefined;
};

export const isRebasedBranchSettled = ({ status }: SettledParams): boolean =>
  isRebaseStopSettled({ status, head: null });

export const rebaseAllBatchSettledOf = ({ run, statusOf }: Params): boolean => {
  if (run === null) {
    return true;
  }
  return run.branches
    .filter((branch) => branch.state === 'auto')
    .every(({ mountId }) => isRebasedBranchSettled({ status: statusOf({ mountId }) ?? undefined }));
};
