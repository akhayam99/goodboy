import { setProjectPlace } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { folderGitProbe } from '../../../shared/lib/folderGit';
import { projectGitStatus } from '../../../shared/lib/repo';
import { projectById } from '../projects/projectIndex';
import { withFolderLease } from '../turn/folderLease/withFolderLease';
import { applyProjectPlace } from './applyProjectPlace';
import { branchesBlockerOf } from './branchesBlockerOf';
import type { FolderGitDeps, FolderGitTargetParams } from './types';

export const workOnBranches = ({ set, get }: FolderGitDeps) => {
  return async ({ projectId }: FolderGitTargetParams): Promise<void> => {
    const project = projectById(get().projects, projectId);
    if (project === undefined) {
      throw new Error('This folder is no longer in a workspace');
    }
    if (project.kind === 'repo') {
      return;
    }
    const outcome = await withFolderLease({
      get,
      projectId,
      holder: `work-on-branches:${projectId}`,
      run: async ({ throwIfLost }) => {
        const [probe, status] = await Promise.all([
          folderGitProbe({ path: project.rootPath }),
          projectGitStatus({ projectPath: project.rootPath }),
        ]);
        const blocker = branchesBlockerOf({
          name: project.name,
          status,
          isOnline: probe.hasRemoteBranch,
        });
        if (blocker !== null) {
          throw new Error(blocker);
        }
        const place = {
          projectId,
          kind: 'repo',
          rootPath: probe.rootPath ?? project.rootPath,
          gitChoice: null,
          ...(probe.remoteUrl !== null && { remoteUrl: probe.remoteUrl }),
        } as const;
        throwIfLost();
        await setProjectPlace({ db: tauriDatabase, ...place });
        applyProjectPlace({ set, ...place });
        set((state) => ({
          folderGit: { ...state.folderGit, [projectId]: probe },
          projectGitStatus: { ...state.projectGitStatus, [projectId]: status },
        }));
      },
    });
    if (outcome.kind === 'busy') {
      throw new Error(
        `${outcome.writer ?? 'A session'} is writing in ${project.name}. Work on branches once that turn ends.`,
      );
    }
  };
};
