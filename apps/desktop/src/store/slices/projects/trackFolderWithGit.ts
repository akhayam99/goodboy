import type { FirstCommit, Project, ProjectId } from '@goodboy/types';
import { setProjectPlace } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { makeFirstCommit } from '../../../shared/lib/folderGit';
import { applyProjectPlace } from '../folder-purpose/applyProjectPlace';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { withFolderLease } from '../turn/folderLease/withFolderLease';
import type { GetFn, SetFn } from './types';
import { projectById } from './projectIndex';

type Input = {
  readonly projectId: ProjectId;
  readonly include: ReadonlyArray<string>;
};

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type PlaceParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly project: Project;
  readonly commit: FirstCommit;
};

const writeInPlace = async ({ set, get, project, commit }: PlaceParams): Promise<void> => {
  const place = {
    projectId: project.id,
    kind: 'folder',
    rootPath: commit.rootPath,
    gitChoice: 'in-place',
  } as const;
  try {
    await setProjectPlace({ db: tauriDatabase, ...place });
    applyProjectPlace({ set, ...place });
  } catch (error) {
    await get().reportError({
      recovery: CHECK_STATE,
      title: `${project.name} is tracked with git, but the change wasn't saved`,
      error,
      severity: 'warning',
      workspaceId: project.workspaceId,
    });
  }
};

export const trackFolderWithGit = ({ set, get }: Deps) => {
  return async ({ projectId, include }: Input): Promise<FirstCommit> => {
    const project = projectById(get().projects, projectId);
    if (project === undefined) {
      throw new Error(`project not found: ${projectId}`);
    }
    const isUnbornRepo =
      project.kind === 'repo' && get().projectGitStatus[projectId]?.state === 'unborn';
    if (project.kind !== 'folder' && !isUnbornRepo) {
      throw new Error(`${project.name} is already tracked with git`);
    }
    const outcome = await withFolderLease({
      get,
      projectId,
      holder: `track-with-git:${projectId}`,
      run: async ({ throwIfLost }) => {
        throwIfLost();
        const commit = await makeFirstCommit({ path: project.rootPath, include });
        if (!isUnbornRepo) {
          await writeInPlace({ set, get, project, commit });
        }
        return commit;
      },
    });
    if (outcome.kind === 'busy') {
      throw new Error(
        `${outcome.writer ?? 'A session'} is writing in ${project.name}. Track it with git once that turn ends.`,
      );
    }
    if (isUnbornRepo) {
      await get().loadProjectGitStatus({ projectId });
    }
    return outcome.value;
  };
};
