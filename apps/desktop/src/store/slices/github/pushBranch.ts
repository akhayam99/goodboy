import { CHECK_STATE } from '../notifications/errorRecovery';
import type { MountId, SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { ONLINE_COPY_CHANGED_MESSAGE } from '../../../features/history/onlineCopyChangedMessage';
import { ORIGIN_MOVED_MESSAGE } from '../../../features/history/originMovedMessage';
import { currentMergeGuardPort } from '../../../features/auto/mergeGuardPort';
import type { SliceDeps } from '../../slice-types';
import { ensureFolderFree } from '../folder-writes/ensureFolderFree';
import { FolderBusyError } from '../folder-writes/folderBusyError';
import { getSessionRepo } from '../worktrees/getSessionRepo';
import { settleHistoryPush } from '../history/settleHistoryPush';
import type { BranchPushResult } from './branchPushResult';
import { forcePushSessionBranch } from './forcePushSessionBranch';
import { pushExpectedLease } from './pushExpectedLease';
import { pushSessionBranch } from './pushSessionBranch';

type PlainGuard = {
  readonly mode: 'plain';
  readonly expectedWorktreePath?: string;
  readonly expectedBranch?: string;
  readonly sha?: string;
  readonly cancelKey?: string;
};

type LeaseGuard =
  | {
      readonly kind: 'confirmed';
      readonly confirmedOnlyOnline: ReadonlyArray<string> | null;
      readonly confirmedRemoteSha: string | null;
    }
  | {
      readonly kind: 'expected';
      readonly expectedRemoteSha: string | null;
      readonly sha?: string;
      readonly worktreePath?: string;
      readonly branch?: string;
    };

type LeaseMode = {
  readonly mode: 'lease';
  readonly guard: LeaseGuard;
};

export type BranchPushParams = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly canPushWhileAgentWorks?: true;
} & (PlainGuard | LeaseMode);

type FailureParams = {
  readonly error: string;
  readonly isCancelled?: true;
};

const MOVED_MESSAGES: ReadonlySet<string> = new Set([
  ORIGIN_MOVED_MESSAGE,
  ONLINE_COPY_CHANGED_MESSAGE,
]);

const branchPushReasonOf = ({
  error,
  isCancelled,
}: FailureParams): 'moved' | 'failed' | 'cancelled' => {
  if (isCancelled === true) {
    return 'cancelled';
  }
  return MOVED_MESSAGES.has(error) ? 'moved' : 'failed';
};

const failureOf = ({ error, isCancelled }: FailureParams): BranchPushResult => ({
  ok: false,
  error,
  reason: branchPushReasonOf({ error, ...(isCancelled === true ? { isCancelled } : {}) }),
});

type RunParams = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly push: PlainGuard | LeaseMode;
};

type GuardedParams = RunParams & Pick<BranchPushParams, 'canPushWhileAgentWorks'>;

type PinnedParams = {
  readonly push: PlainGuard | LeaseMode;
};

const pinnedShaOf = ({ push }: PinnedParams): string | null => {
  if (push.mode === 'plain') {
    return push.sha ?? null;
  }
  return push.guard.kind === 'expected' ? (push.guard.sha ?? null) : null;
};

export const pushBranch = ({ set, get }: SliceDeps) => {
  const run = async ({ sessionId, mountId, push }: RunParams): Promise<BranchPushResult> => {
    if (push.mode === 'plain') {
      const result = await pushSessionBranch({
        get,
        sessionId,
        mountId,
        ...(push.expectedWorktreePath !== undefined && {
          expectedWorktreePath: push.expectedWorktreePath,
        }),
        ...(push.expectedBranch !== undefined && { expectedBranch: push.expectedBranch }),
        ...(push.sha !== undefined && { sha: push.sha }),
        ...(push.cancelKey !== undefined && { cancelKey: push.cancelKey }),
      });
      return result.ok
        ? result
        : failureOf({
            error: result.error,
            ...(result.isCancelled === true && { isCancelled: result.isCancelled }),
          });
    }
    const { guard } = push;
    if (guard.kind === 'confirmed') {
      const result = await forcePushSessionBranch({
        get,
        sessionId,
        mountId,
        confirmedOnlyOnline: guard.confirmedOnlyOnline,
        confirmedRemoteSha: guard.confirmedRemoteSha,
      });
      return result.ok ? result : failureOf({ error: result.error });
    }
    return pushExpectedLease({
      get,
      sessionId,
      mountId,
      expectedRemoteSha: guard.expectedRemoteSha,
      ...(guard.sha !== undefined && { sha: guard.sha }),
      ...(guard.worktreePath !== undefined && { worktreePath: guard.worktreePath }),
      ...(guard.branch !== undefined && { branch: guard.branch }),
    });
  };
  const ensureCanPush = ({
    sessionId,
    mountId,
    canPushWhileAgentWorks,
  }: Omit<GuardedParams, 'push'>): void => {
    const repo = getSessionRepo({ get, sessionId, mountId });
    if (canPushWhileAgentWorks !== true && repo !== null) {
      ensureFolderFree({ get, sessionId, mountId, worktreePath: repo.worktreePath });
    }
  };
  const guarded = async ({ push, ...place }: GuardedParams): Promise<BranchPushResult> => {
    const { sessionId, mountId } = place;
    ensureCanPush(place);
    const guard = currentMergeGuardPort();
    const repo = getSessionRepo({ get, sessionId, mountId });
    if (guard === null || repo === null) {
      return run({ sessionId, mountId, push });
    }
    return guard({
      sessionId,
      mountId,
      worktreePath: repo.worktreePath,
      branch: repo.branch,
      projectId: repo.projectId,
      sha: pinnedShaOf({ push }),
      push: async () => {
        ensureCanPush(place);
        return run({ sessionId, mountId, push });
      },
    });
  };
  return async ({
    sessionId,
    mountId,
    canPushWhileAgentWorks,
    ...push
  }: BranchPushParams): Promise<BranchPushResult> => {
    let result: BranchPushResult;
    try {
      result = await guarded({
        sessionId,
        mountId,
        push,
        ...(canPushWhileAgentWorks === true && { canPushWhileAgentWorks }),
      });
    } catch (error) {
      const reason = error instanceof FolderBusyError ? 'busy' : 'failed';
      return { ok: false, error: formatError(error), reason };
    }
    if (!result.ok || push.mode !== 'lease') {
      return result;
    }
    try {
      await settleHistoryPush({ set, get, sessionId, mountId });
    } catch (error) {
      await get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't finish recording the push.",
        error,
        severity: 'warning',
        sessionId,
      });
    }
    return result;
  };
};
