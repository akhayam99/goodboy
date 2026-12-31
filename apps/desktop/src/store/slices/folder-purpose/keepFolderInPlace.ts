import { setProjectPlace } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { prepareLinkedFolder } from '../file-versions/prepareLinkedFolder';
import { projectById } from '../projects/projectIndex';
import { applyProjectPlace } from './applyProjectPlace';
import type { FolderGitDeps, FolderGitTargetParams } from './types';

export const keepFolderInPlace = ({ set, get }: FolderGitDeps) => {
  return async ({ projectId }: FolderGitTargetParams): Promise<void> => {
    const project = projectById(get().projects, projectId);
    if (project === undefined) {
      throw new Error('This folder is no longer in a workspace');
    }
    const isRepo = project.kind === 'repo';
    const place = {
      projectId,
      kind: 'folder',
      rootPath: project.rootPath,
      gitChoice: 'in-place',
      ...(isRepo && { purpose: 'code' as const }),
    } as const;
    const outcome = await setProjectPlace({
      db: tauriDatabase,
      ...place,
      isRefusedWhenMounted: isRepo,
    });
    if (outcome === 'mounted') {
      throw new Error(`${project.name} has a branch open in a session.`);
    }
    applyProjectPlace({ set, ...place });
    if (isRepo) {
      prepareLinkedFolder({ get, project: { ...project, kind: 'folder' } });
    }
  };
};
