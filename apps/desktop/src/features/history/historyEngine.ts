import { Channel } from '@tauri-apps/api/core';
import { invokeCommand } from '../../shared/lib/invokeCommand';
import { signingErrorOf } from './signingErrorOf';
import { invokeHistory } from './invokeHistory';
import type {
  HistoryBackup,
  HistoryBackupFacts,
  HistoryForgetOutcome,
  HistoryGraph,
  HistoryMoveOutcome,
  HistoryOriginAhead,
  HistoryPlanArgs,
  HistoryPlanPrediction,
  HistoryRebasePlan,
  HistoryRemoteLease,
  HistoryRewriterCheck,
  HistoryRunOutcome,
  HistoryTrialProgress,
  HistoryTrialResult,
  LeasePushOutcome,
} from '@goodboy/types';

type MoveBranchParams = {
  readonly shouldStash?: boolean;
  readonly restoreStash?: string;
  readonly worktreePath: string;
  readonly branch: string;
  readonly expectedHead: string;
  readonly newHead: string;
};

type RestoreParams = {
  readonly isLive?: boolean;
  readonly shouldStash?: boolean;
  readonly worktreePath: string;
  readonly branch: string;
  readonly expectedHead: string;
  readonly backupRef: string;
};

type BackupsParams = {
  readonly worktreePath: string;
  readonly branch: string;
};

type LeasePushParams = {
  readonly worktreePath: string;
  readonly branch: string;
  readonly expectedRemoteSha: string | null;
  readonly sourceSha?: string;
  readonly workspaceId: string | null;
  readonly projectId: string | null;
};

const toArgs = (plan: HistoryPlanArgs) => ({
  worktreePath: plan.worktreePath,
  base: plan.base,
  head: plan.head,
  steps: plan.steps.map((step) => ({
    sha: step.sha,
    verb: step.verb,
    message: step.message ?? null,
    target: step.target ?? null,
  })),
  onto: plan.onto ?? null,
});

export const predictHistoryPlan = async (plan: HistoryPlanArgs): Promise<HistoryPlanPrediction> =>
  invokeCommand<HistoryPlanPrediction>('history_plan_predict', { args: toArgs(plan) });

export const tryHistoryPlan = async (plan: HistoryPlanArgs): Promise<HistoryTrialResult> =>
  invokeCommand<HistoryTrialResult>('history_plan_try', { args: toArgs(plan) });

type RunPlanParams = {
  readonly plan: HistoryPlanArgs;
  readonly branch: string;
  readonly onProgress: (progress: HistoryTrialProgress) => void;
};

export const runHistoryPlan = async ({
  plan,
  branch,
  onProgress,
}: RunPlanParams): Promise<HistoryRunOutcome> => {
  const channel = new Channel<HistoryTrialProgress>();
  channel.onmessage = onProgress;
  return invokeHistory<HistoryRunOutcome>({
    command: 'history_plan_run',
    args: { args: { plan: toArgs(plan), branch }, onProgress: channel },
  });
};

type GraphParams = {
  readonly worktreePath: string;
  readonly baseBranch: string | null;
  readonly branch: string;
};

export const readHistoryGraph = async ({
  worktreePath,
  baseBranch,
  branch,
}: GraphParams): Promise<HistoryGraph> =>
  invokeCommand<HistoryGraph>('history_graph', { worktreePath, baseBranch, branch });

export const applyHistoryPlan = async ({
  shouldStash,
  ...args
}: MoveBranchParams): Promise<HistoryMoveOutcome> =>
  invokeHistory<HistoryMoveOutcome>({
    command: 'history_plan_apply',
    args: { args: { ...args, ...(shouldStash === true ? { stash: true } : {}) } },
  });

type ForgetParams = {
  readonly worktreePath: string;
  readonly branch: string;
  readonly expectedHead: string;
  readonly stash: string;
};

export const forgetSavedFiles = async ({
  stash,
  ...args
}: ForgetParams): Promise<HistoryForgetOutcome> =>
  invokeHistory<HistoryForgetOutcome>({
    command: 'history_plan_apply',
    args: { args: { ...args, newHead: args.expectedHead, forgetStash: stash } },
  });

export const restoreHistoryBackup = async ({
  isLive,
  shouldStash,
  ...args
}: RestoreParams): Promise<HistoryMoveOutcome> =>
  invokeHistory<HistoryMoveOutcome>({
    command: 'history_restore',
    args: {
      args: {
        ...args,
        ...(isLive === true ? { isLive: true } : {}),
        ...(shouldStash === true ? { stash: true } : {}),
      },
    },
  });

export const listHistoryBackups = async ({
  worktreePath,
  branch,
}: BackupsParams): Promise<ReadonlyArray<HistoryBackup>> =>
  invokeCommand<ReadonlyArray<HistoryBackup>>('history_backups_list', { worktreePath, branch });

type CreateBackupParams = {
  readonly worktreePath: string;
  readonly branch: string;
  readonly sha: string;
};

export const createHistoryBackup = async ({
  worktreePath,
  branch,
  sha,
}: CreateBackupParams): Promise<string> =>
  invokeCommand<string>('history_backup_create', { worktreePath, branch, sha });

type BackupFactsParams = {
  readonly worktreePath: string;
  readonly baseRef: string;
  readonly backupSha: string;
  readonly nextSha: string;
  readonly head: string;
};

export const readHistoryBackupFacts = async ({
  worktreePath,
  baseRef,
  backupSha,
  nextSha,
  head,
}: BackupFactsParams): Promise<HistoryBackupFacts> =>
  invokeCommand<HistoryBackupFacts>('history_backup_facts', {
    worktreePath,
    baseRef,
    backupSha,
    nextSha,
    head,
  });

export const isHistoryPredictionSupported = async (): Promise<boolean> =>
  invokeCommand<boolean>('history_git_supported').catch(() => false);

export const pushWithLease = async ({
  worktreePath,
  branch,
  expectedRemoteSha,
  sourceSha,
  workspaceId,
  projectId,
}: LeasePushParams): Promise<LeasePushOutcome> =>
  invokeCommand<LeasePushOutcome>('git_push_with_lease', {
    cwd: worktreePath,
    branch,
    expectedRemoteSha,
    sourceSha: sourceSha ?? null,
    workspaceId,
    projectId,
  });

type RemoteLeaseParams = {
  readonly worktreePath: string;
  readonly branch: string;
  readonly expectedHead: string;
  readonly incorporated: string | null;
  readonly incorporatedSince: string | null;
  readonly workspaceId: string | null;
  readonly projectId: string | null;
};

export const readRemoteLease = async ({
  worktreePath,
  branch,
  expectedHead,
  incorporated,
  incorporatedSince,
  workspaceId,
  projectId,
}: RemoteLeaseParams): Promise<HistoryRemoteLease> =>
  invokeCommand<HistoryRemoteLease>('history_remote_lease', {
    worktreePath,
    branch,
    expectedHead,
    incorporated,
    incorporatedSince,
    workspaceId,
    projectId,
  });

type RebasePlanParams = {
  readonly worktreePath: string;
  readonly baseBranch: string | null;
  readonly fetches: boolean;
};

export const readRebasePlan = async ({
  worktreePath,
  baseBranch,
  fetches,
}: RebasePlanParams): Promise<HistoryRebasePlan> =>
  invokeCommand<HistoryRebasePlan>('history_rebase_plan', { worktreePath, baseBranch, fetches });

type PrepareRewriteParams = {
  readonly plan: HistoryPlanArgs;
  readonly slug: string;
};

export const prepareHistoryRewrite = async ({
  plan,
  slug,
}: PrepareRewriteParams): Promise<HistoryTrialResult> =>
  invokeCommand<HistoryTrialResult>('history_rewriter_prepare', {
    args: { plan: toArgs(plan), slug },
  });

type CollectRewriteParams = {
  readonly conflictFiles?: ReadonlyArray<string>;
  readonly reviewedHead?: string;
  readonly plan: HistoryPlanArgs;
  readonly copyPath: string;
  readonly skipped: ReadonlyArray<string>;
  readonly keepsCopy: boolean;
};

export const collectHistoryRewrite = async ({
  plan,
  copyPath,
  skipped,
  keepsCopy,
  conflictFiles = [],
  reviewedHead,
}: CollectRewriteParams): Promise<HistoryRewriterCheck> =>
  invokeCommand<HistoryRewriterCheck>('history_rewriter_collect', {
    args: { plan: toArgs(plan), copyPath, skipped, keepsCopy, conflictFiles, reviewedHead },
  }).catch((error: unknown) => {
    throw signingErrorOf({ error }) ?? error;
  });

export type HistoryCopyGitDirs = {
  readonly gitDir: string;
  readonly objectsDir: string;
  readonly packedRefsLock: string;
};

export const readHistoryCopyGitDirs = async ({
  copyPath,
}: {
  readonly copyPath: string;
}): Promise<HistoryCopyGitDirs | null> =>
  invokeCommand<HistoryCopyGitDirs | null>('history_copy_git_dirs', { copyPath });

type DiscardCopyParams = {
  readonly worktreePath: string;
  readonly copyPath: string;
};

export const discardHistoryCopy = async ({
  worktreePath,
  copyPath,
}: DiscardCopyParams): Promise<void> =>
  invokeCommand<void>('history_copy_discard', { worktreePath, copyPath });

type OriginAheadParams = {
  readonly worktreePath: string;
  readonly branch: string;
  readonly since: string | null;
  readonly isBringingIn: boolean;
  readonly workspaceId: string | null;
  readonly projectId: string | null;
};

export const readOriginAhead = async ({
  worktreePath,
  branch,
  since,
  isBringingIn,
  workspaceId,
  projectId,
}: OriginAheadParams): Promise<HistoryOriginAhead> =>
  invokeCommand<HistoryOriginAhead>('history_origin_ahead', {
    worktreePath,
    branch,
    since,
    refuseMerges: isBringingIn,
    workspaceId,
    projectId,
  });
