import type { MountId, SessionMountView } from '@goodboy/types';

type Params = {
  readonly mounts: ReadonlyArray<SessionMountView>;
  readonly branch: string | null;
};

export const startRunMountIdOf = ({ mounts, branch }: Params): MountId | null => {
  if (branch === null) {
    return null;
  }
  const matches = mounts.filter((mount) => mount.isAttached && mount.branch === branch);
  const [first] = matches;
  return first === undefined ? null : first.id;
};
