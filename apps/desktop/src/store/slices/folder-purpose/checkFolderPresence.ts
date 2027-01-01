import {
  readFolderPresence,
  type FolderPresence,
} from '../../../features/file-versions/readFolderPresence';
import { projectById } from '../projects/projectIndex';
import { storeFolderPresence } from './storeFolderPresence';
import type { FolderSignalsDeps, FolderGitTargetParams } from './types';

export const checkFolderPresence =
  ({ set, get, latest }: FolderSignalsDeps) =>
  async ({ projectId }: FolderGitTargetParams): Promise<FolderPresence | null> => {
    const project = projectById(get().projects, projectId);
    if (project === undefined) {
      return null;
    }
    const outcome = await latest.run({
      key: `presence:${projectId}`,
      request: async () => ({
        presence: await readFolderPresence({ folderPath: project.rootPath }),
      }),
      apply: ({ presence }) => storeFolderPresence({ set, get, project, presence }),
    });
    if (outcome === 'stale') {
      return null;
    }
    return get().folderPresence[projectId] ?? null;
  };
