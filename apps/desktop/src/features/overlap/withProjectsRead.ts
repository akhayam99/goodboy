import type { MountId, ProjectId } from '@goodboy/types';
import type { LiveMount } from './readLiveMounts';

type Params = Readonly<{
  known: ReadonlyArray<LiveMount>;
  read: ReadonlyArray<LiveMount>;
  mountIds: ReadonlyArray<MountId>;
}>;

export const withProjectsRead = ({ known, read, mountIds }: Params): ReadonlyArray<LiveMount> => {
  const asked = new Set(mountIds);
  const projectIds = new Set<ProjectId>(
    [...read, ...known.filter((mount) => asked.has(mount.mountId))].flatMap((mount) =>
      mount.projectId === null ? [] : [mount.projectId],
    ),
  );
  return [
    ...known.filter((mount) => mount.projectId === null || !projectIds.has(mount.projectId)),
    ...read,
  ];
};
