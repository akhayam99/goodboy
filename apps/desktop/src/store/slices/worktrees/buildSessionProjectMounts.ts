import type { SessionWorktree } from '@goodboy/db';
import type { MountId, Project, SessionProjectMount } from '@goodboy/types';
import { projectById } from '../projects/projectIndex';

type Params = {
  readonly projects: ReadonlyArray<Project>;
  readonly rows: ReadonlyArray<SessionWorktree>;
};

export const buildSessionProjectMounts = ({
  projects,
  rows,
}: Params): ReadonlyArray<SessionProjectMount> =>
  rows.flatMap((row) => {
    if (row.projectId === undefined) {
      return [];
    }
    const project = projectById(projects, row.projectId);
    if (project === undefined) {
      return [];
    }
    return [
      {
        mountId: row.id as MountId,
        sessionId: row.sessionId,
        projectId: row.projectId,
        mountName: row.mountName ?? project.name,
        worktreePath: row.worktreePath,
        lastWorktreePath: row.worktreePath,
        repoRoot: project.rootPath,
        branch: row.branch,
        baseBranch: project.baseBranch ?? null,
        parallelIndex: row.parallelIndex,
        isAttached: true,
        diskState: 'present',
        revision: row.revision ?? 0,
        repoSlug: row.repoSlug ?? null,
      },
    ];
  });
