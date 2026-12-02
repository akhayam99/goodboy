import type { WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { worktreeSyncBranchRef, type BranchRefSync } from '../../../features/worktree/worktree';

const FETCH_ALWAYS_SHA = 'HEAD';
const SYNC_WAIT_MS = 10_000;
const UNCHANGED: BranchRefSync = { kind: 'unchanged' };

type Params = {
  readonly worktreePath: string;
  readonly branch: string | null;
  readonly sha?: string;
  readonly workspaceId: WorkspaceId;
  readonly projectId: string;
};

type SyncParams = {
  readonly worktreePath: string;
  readonly branch: string;
  readonly sha: string;
  readonly workspaceId: WorkspaceId;
  readonly projectId: string;
};

const syncOnce = async ({
  worktreePath,
  branch,
  sha,
  workspaceId,
  projectId,
}: SyncParams): Promise<BranchRefSync> => {
  try {
    return await worktreeSyncBranchRef({
      worktreePath,
      branch,
      expectedSha: sha,
      workspaceId,
      projectId,
    });
  } catch (error) {
    return { kind: 'failed', message: formatError(error) };
  }
};

export const syncBranchRefAfterStop = async ({
  worktreePath,
  branch,
  sha,
  workspaceId,
  projectId,
}: Params): Promise<BranchRefSync> => {
  if (branch === null) {
    return UNCHANGED;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const patience = new Promise<BranchRefSync>((resolve) => {
    timer = setTimeout(() => resolve(UNCHANGED), SYNC_WAIT_MS);
  });
  try {
    return await Promise.race([
      syncOnce({
        worktreePath,
        branch,
        sha: sha ?? FETCH_ALWAYS_SHA,
        workspaceId,
        projectId,
      }),
      patience,
    ]);
  } finally {
    clearTimeout(timer);
  }
};
