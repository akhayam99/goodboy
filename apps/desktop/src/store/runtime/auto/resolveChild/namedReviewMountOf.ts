import { isPullNamedIn, type PickableMount } from '@goodboy/core/auto';

type NamedParams = {
  readonly task: string;
  readonly mountId: string | null;
  readonly primaryMountId: string | null;
  readonly mounts: ReadonlyArray<PickableMount>;
};

type BranchParams = {
  readonly mount: PickableMount;
};

export const namedReviewMountOf = ({
  task,
  mountId,
  primaryMountId,
  mounts,
}: NamedParams): PickableMount | null => {
  const isNamedByBranch = ({ mount }: BranchParams): boolean =>
    mount.branch !== null && mount.branch !== '' && task.includes(mount.branch);
  const isPull = isPullNamedIn({ text: task });
  if (mountId !== null) {
    const explicit = mounts.find((mount) => mount.id === mountId || mount.mountName === mountId);
    if (explicit === undefined) {
      return null;
    }
    return isPull || isNamedByBranch({ mount: explicit }) ? explicit : null;
  }
  const byBranch = mounts.filter((mount) => isNamedByBranch({ mount }));
  if (byBranch.length === 1) {
    return byBranch[0] ?? null;
  }
  if (!isPull || byBranch.length > 1) {
    return null;
  }
  return mounts.find((mount) => mount.id === primaryMountId) ?? null;
};
