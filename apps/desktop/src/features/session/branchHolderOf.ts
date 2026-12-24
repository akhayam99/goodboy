import type { MountId, SessionMountView } from '@goodboy/types';

export type BranchPlace = Readonly<{
  projectId: string;
  branch: string;
}>;

type Params = {
  readonly place: BranchPlace;
  readonly mounts: ReadonlyArray<SessionMountView>;
  readonly mountId?: string | null;
};

export const branchHolderOf = ({ place, mounts, mountId = null }: Params): MountId | null => {
  const holders = mounts.filter(
    (mount) => mount.projectId === place.projectId && mount.branch === place.branch,
  );
  const holder =
    holders.find((mount) => mount.id === mountId && mount.isAttached) ??
    holders.find((mount) => mount.isAttached) ??
    holders.find((mount) => mount.id === mountId) ??
    holders[0];
  return holder?.id ?? null;
};
