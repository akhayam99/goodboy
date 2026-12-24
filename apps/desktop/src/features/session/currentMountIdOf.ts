import type { MountId, SessionMountView } from '@goodboy/types';
import { branchHolderOf, type BranchPlace } from './branchHolderOf';

type Params = {
  readonly mountId: string;
  readonly mounts: ReadonlyArray<SessionMountView>;
  readonly placeByMountId?: ReadonlyMap<string, BranchPlace>;
};

const NO_PLACES: ReadonlyMap<string, BranchPlace> = new Map();

export const currentMountIdOf = ({
  mountId,
  mounts,
  placeByMountId = NO_PLACES,
}: Params): MountId | null => {
  const known = mounts.find((mount) => mount.id === mountId);
  if (known?.isAttached === true) {
    return known.id;
  }
  const place = known ?? placeByMountId.get(mountId);
  if (place === undefined || place.branch === '') {
    return known?.id ?? null;
  }
  return branchHolderOf({ place, mounts, mountId });
};
