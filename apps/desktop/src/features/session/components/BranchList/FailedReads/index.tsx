import { Button } from '@goodboy/ui';
import type { MountId } from '@goodboy/types';
import type { RetryMountReadParams } from '../../../../../shared/lib/mountReadOf';
import { countNoun } from '../../../../../shared/utils/countNoun';

type Props = {
  readonly failedMountIds: ReadonlySet<MountId>;
  readonly retryingMountIds: ReadonlySet<MountId>;
  readonly branchByMountId: ReadonlyMap<string, string>;
  readonly onRetry: (params: RetryMountReadParams) => void;
};

const RETRY = 'Retry';

type WhatParams = {
  readonly mountIds: ReadonlyArray<MountId>;
  readonly branchByMountId: ReadonlyMap<string, string>;
};

const unreadBranchesOf = ({ mountIds, branchByMountId }: WhatParams): string => {
  const [first] = mountIds;
  const name = first === undefined ? undefined : branchByMountId.get(first);
  return mountIds.length === 1 && name !== undefined
    ? name
    : countNoun({ count: mountIds.length, one: 'branch', many: 'branches' });
};

export const FailedReads = ({
  failedMountIds,
  retryingMountIds,
  branchByMountId,
  onRetry,
}: Props) => {
  const mountIds = [...new Set([...failedMountIds, ...retryingMountIds])];
  if (mountIds.length === 0) {
    return null;
  }
  const isRetrying = retryingMountIds.size > 0;
  return (
    <div
      role="status"
      data-read-retry=""
      className="flex min-h-7 min-w-0 items-center gap-default text-meta text-muted-foreground"
    >
      <span className="min-w-0 truncate">
        {`Couldn't read the pull request state of ${unreadBranchesOf({ mountIds, branchByMountId })}`}
      </span>
      <Button
        size="xs"
        variant="quiet"
        isFlush
        isBusy={isRetrying}
        className="shrink-0"
        onClick={() => failedMountIds.forEach((mountId) => onRetry({ mountId }))}
      >
        {RETRY}
      </Button>
    </div>
  );
};
