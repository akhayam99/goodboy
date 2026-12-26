import type { SessionMountView, SessionProjectMount } from '@goodboy/types';

type Params = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly views: ReadonlyArray<SessionMountView>;
  readonly requestedPath: string | null;
};

export const removedMountOf = ({
  mounts,
  views,
  requestedPath,
}: Params): SessionProjectMount | null => {
  if (requestedPath === null || mounts.some((mount) => mount.worktreePath === requestedPath)) {
    return null;
  }
  const view = views.find(
    (candidate) => !candidate.isAttached && candidate.lastWorktreePath === requestedPath,
  );
  return view === undefined
    ? null
    : {
        mountId: view.id,
        sessionId: view.sessionId,
        projectId: view.projectId,
        mountName: view.mountName,
        worktreePath: '',
        lastWorktreePath: view.lastWorktreePath,
        repoRoot: view.repoRoot,
        branch: view.branch,
        baseBranch: view.baseBranch,
        parallelIndex: view.parallelIndex,
        isAttached: false,
        diskState: view.diskState,
        revision: view.revision,
      };
};
