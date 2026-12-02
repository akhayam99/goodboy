import type { MountId, SessionId } from '@goodboy/types';
import { gitPush } from '../../../features/integrations/github/github';
import { isCancelledFailure } from '../../../shared/lib/processCancel/isCancelledFailure';
import { pushOutputOf } from '../../../shared/utils/pushOutputOf';
import { refreshWorktreeStatuses } from '../../runtime/worktreeStatuses/cache';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { getSessionRepo } from '../worktrees/getSessionRepo';
import { syncBranchRefAfterStop } from './syncBranchRefAfterStop';
import type { GetFn } from './types';
import { sessionById } from '../sessions/sessionIndex';

const PUSH_STOPPED_MESSAGE = 'The push was stopped.';

type PushResult = { ok: true } | { ok: false; error: string; isCancelled?: true };

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly expectedWorktreePath?: string;
  readonly expectedBranch?: string;
  readonly sha?: string;
  readonly cancelKey?: string;
};

export const pushSessionBranch = async ({
  get,
  sessionId,
  mountId,
  expectedWorktreePath,
  expectedBranch,
  sha,
  cancelKey,
}: Params): Promise<PushResult> => {
  const session = sessionById(get().sessions, sessionId);
  if (!session) {
    return { ok: false, error: 'session not found' };
  }
  const repo = getSessionRepo({ get, sessionId, mountId });
  if (repo == null) {
    return { ok: false, error: 'no worktree resolved for this mount to push from' };
  }
  if (expectedWorktreePath !== undefined && repo.worktreePath !== expectedWorktreePath) {
    return { ok: false, error: 'this mount moved to another worktree, so nothing was pushed' };
  }
  if (expectedBranch !== undefined && repo.branch !== expectedBranch) {
    return {
      ok: false,
      error: `this mount is on ${repo.branch} now, not ${expectedBranch}, so nothing was pushed`,
    };
  }
  const branch = repo.branch.length > 0 ? repo.branch : null;
  const readRealState = async (): Promise<void> => {
    await refreshWorktreeStatuses({ worktreePaths: [repo.worktreePath] }).catch(() => undefined);
    void get().refreshSessionPr(sessionId, { mountId, force: true, silent: true });
  };
  let push: Awaited<ReturnType<typeof gitPush>>;
  try {
    push = await gitPush({
      cwd: repo.worktreePath,
      branch,
      workspaceId: session.workspaceId,
      projectId: repo.projectId,
      sha,
      ...(cancelKey === undefined ? {} : { cancelKey }),
    });
  } catch (error) {
    if (!isCancelledFailure({ error })) {
      throw error;
    }
    const synced = await syncBranchRefAfterStop({
      worktreePath: repo.worktreePath,
      branch,
      workspaceId: session.workspaceId,
      projectId: repo.projectId,
      ...(sha === undefined ? {} : { sha }),
    });
    if (synced.kind === 'failed') {
      await get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't check whether the push reached the server.",
        error: synced.message,
        severity: 'warning',
        sessionId,
      });
    }
    await readRealState();
    return { ok: false, error: PUSH_STOPPED_MESSAGE, isCancelled: true };
  }
  if (push.exitCode !== 0) {
    const error =
      pushOutputOf({ stdout: push.stdout, stderr: push.stderr }) ||
      `git push exited with ${push.exitCode}`;
    get().recordLocalCheck({ mountId, answer: { error }, at: Date.now() });
    return { ok: false, error };
  }
  get().recordLocalCheck({ mountId, answer: { error: null }, at: Date.now() });
  await readRealState();
  return { ok: true };
};
