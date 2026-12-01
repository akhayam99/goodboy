import type { MountId, SessionMountView } from '@goodboy/types';

type Params = {
  readonly mounts: ReadonlyArray<SessionMountView>;
  readonly mountId: MountId | null;
};

export const startRunMountIdOf = ({ mounts, mountId }: Params): MountId | null => {
  if (mountId === null) {
    return null;
  }
  const found = mounts.find((mount) => mount.isAttached && mount.id === mountId);
  return found === undefined ? null : found.id;
};
