import { listMountPathOwnership } from '@goodboy/db';
import { tauriDatabase } from '../../shared/lib/db';
import { listTrustProjects } from './listTrustProjects';

export const listTrustPaths = async (): Promise<ReadonlyArray<string>> => {
  const [projects, mounts] = await Promise.all([
    listTrustProjects(),
    listMountPathOwnership(tauriDatabase),
  ]);
  const inUse = mounts.filter((mount) => !mount.isSessionDeleted && !mount.isSessionArchived);
  return [
    ...new Set([
      ...projects.map((project) => project.rootPath),
      ...inUse.map((mount) => mount.worktreePath),
    ]),
  ];
};
