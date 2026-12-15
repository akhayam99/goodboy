import { isPullNamedIn, type PickableMount } from '@goodboy/core/auto';

type NamedParams = {
  readonly task: string;
  readonly mountId: string | null;
  readonly primaryMountId: string | null;
  readonly mounts: ReadonlyArray<PickableMount>;
};

export const namedReviewMountOf = ({
  task,
  mountId,
  primaryMountId,
  mounts,
}: NamedParams): PickableMount | null => {
  const byBranch = mounts.find((mount) => mount.branch !== null && task.includes(mount.branch));
  if (byBranch !== undefined) {
    return byBranch;
  }
  if (!isPullNamedIn({ text: task })) {
    return null;
  }
  return (
    mounts.find((mount) => mount.id === mountId) ??
    mounts.find((mount) => mount.id === primaryMountId) ??
    null
  );
};
