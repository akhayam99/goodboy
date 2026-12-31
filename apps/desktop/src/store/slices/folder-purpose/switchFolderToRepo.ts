import { setProjectPlace } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { validateGitRepo } from '../../../shared/lib/repo';
import { isSamePlace } from '../../../shared/utils/nativePath/isSamePlace';
import { projectById } from '../projects/projectIndex';
import { applyProjectPlace } from './applyProjectPlace';
import { storeFolderGitNotice } from './storeFolderGitNotice';
import type { FolderGitDeps, FolderGitTargetParams } from './types';

export const switchFolderToRepo = ({ set, get }: FolderGitDeps) => {
  return async ({ projectId }: FolderGitTargetParams): Promise<void> => {
    const project = projectById(get().projects, projectId);
    if (project === undefined) {
      throw new Error('This folder is no longer in a workspace');
    }
    if (project.kind !== 'folder') {
      storeFolderGitNotice({ set, projectId, notice: null });
      return;
    }
    const check = await validateGitRepo(project.rootPath);
    if (check.isRepo === false || check.rootPath == null) {
      throw new Error(check.error ?? `Goodboy no longer finds git in ${project.name}`);
    }
    const rootPath = check.rootPath;
    const taken = get().projects.filter(
      (candidate) =>
        candidate.id !== projectId &&
        candidate.workspaceId === project.workspaceId &&
        isSamePlace({ path: candidate.rootPath, other: rootPath }),
    )[0];
    if (taken !== undefined) {
      throw new Error(`${taken.name} already works on the repository at ${rootPath}`);
    }
    if (get().folderPurpose[projectId] === 'documents') {
      await get().setFolderPurpose({ projectId, purpose: 'code' });
    }
    const place = { projectId, kind: 'repo', rootPath, gitChoice: null } as const;
    await setProjectPlace({ db: tauriDatabase, ...place });
    applyProjectPlace({ set, ...place });
  };
};
