import { listOpenFolders } from './listOpenFolders';
import { listTrustProjects } from './listTrustProjects';

export const listTrustPaths = async (): Promise<ReadonlyArray<string>> => {
  const [projects, mounts] = await Promise.all([listTrustProjects(), listOpenFolders()]);
  return [
    ...new Set([
      ...projects.map((project) => project.rootPath),
      ...mounts.map((mount) => mount.worktreePath),
    ]),
  ];
};
