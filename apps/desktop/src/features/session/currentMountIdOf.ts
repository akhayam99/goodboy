import type { MountId, ProjectId, SessionMountView } from '@goodboy/types';

export type MountPlace = Readonly<{
  projectId: ProjectId | string;
  branch: string;
}>;

type Params = {
  readonly mountId: string;
  readonly mounts: ReadonlyArray<SessionMountView>;
  readonly placeByMountId?: ReadonlyMap<string, MountPlace>;
};

const NO_PLACES: ReadonlyMap<string, MountPlace> = new Map();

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
  const holders = mounts.filter(
    (mount) => mount.projectId === place.projectId && mount.branch === place.branch,
  );
  return (holders.find((mount) => mount.isAttached) ?? holders.at(-1))?.id ?? null;
};
