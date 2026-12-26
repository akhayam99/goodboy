import type { SessionMountView } from '@goodboy/types';
import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';
import { FIX_RUN_MOUNT } from '../resolveSeed';

type Params = {
  readonly isAttached: boolean;
};

export const storyMountView = ({ isAttached }: Params): SessionMountView => {
  const { mountId, sessionId, projectId, worktreePath, branch, mountName, repoRoot } =
    FIX_RUN_MOUNT;
  const at = nowIso({});
  return {
    id: mountId,
    sessionId,
    projectId,
    worktreePath: isAttached ? worktreePath : null,
    lastWorktreePath: worktreePath,
    branch,
    baseBranch: 'main',
    parallelIndex: 0,
    mountName,
    repoSlug: null,
    repoRoot,
    isAttached,
    diskState: isAttached ? 'present' : 'removed',
    revision: 2,
    createdAt: at,
    updatedAt: at,
  };
};
