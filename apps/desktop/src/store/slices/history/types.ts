import type {
  AgentId,
  BranchCommit,
  HistoryGraph,
  HistoryRebaseCommit,
  HistoryRewriterCheck,
  HistoryPlanArgs,
  HistoryPlanPrediction,
  HistoryStep,
  HistoryShaMove,
  HistoryTrialProgress,
  MountId,
  ProjectId,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';
import type { CombineMode } from '../../../features/history/historyPlan';
import type { HistoryAction } from '../../../features/history/historyRowMarks';

export type { SetFn, GetFn } from '../../slice-types';

export type HistoryRunOrigin = 'plan' | 'rebase';

export type HistoryRunPhase =
  | 'choosing'
  | 'set-aside'
  | 'restore-conflict'
  | 'predicting'
  | 'trying'
  | 'waiting'
  | 'applying'
  | 'pushing'
  | 'rewriting'
  | 'rewritten'
  | 'applied'
  | 'pushed'
  | 'restored'
  | 'stopped';

export type HistoryStopReason =
  | 'conflict'
  | 'hook'
  | 'stuck'
  | 'invalid'
  | 'unverified'
  | 'origin-moved'
  | 'head-moved'
  | 'blocked'
  | 'dirty'
  | 'no-provider'
  | 'push-failed'
  | 'failed';

export type HistoryStop = {
  readonly review?: HistoryRewriterCheck['review'];
  readonly reason: HistoryStopReason;
  readonly message: string;
  readonly files: ReadonlyArray<string>;
  readonly sha: string | null;
  readonly head?: string;
};

export type HistoryIdentity = {
  readonly worktreePath: string;
  readonly branch: string;
  readonly projectId: ProjectId;
};

type HistoryRewriteResult = {
  readonly head: string;
  readonly expectedHead: string;
  readonly map: ReadonlyArray<HistoryShaMove>;
  readonly isTreeEqual: boolean;
  readonly changedFiles: ReadonlyArray<string>;
  readonly byAgent: boolean;
  readonly identity: HistoryIdentity;
};

export type HistoryThreadShas = {
  readonly threadId: string;
  readonly commitShas: ReadonlyArray<string>;
  readonly fixupOfSha: string | null;
  readonly replacesSha: string | null;
};

export type HistoryRun = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly origin: HistoryRunOrigin;
  readonly phase: HistoryRunPhase;
  readonly planId: string | null;
  readonly agentId: AgentId | null;
  readonly copyPath: string | null;
  readonly stop: HistoryStop | null;
  readonly result: HistoryRewriteResult | null;
  readonly backupRef: string | null;
  readonly remoteSha: string | null;
  readonly holder: string | null;
  readonly progress: HistoryTrialProgress | null;
  readonly applied: HistoryApplied | null;
  readonly identity: HistoryIdentity | null;
  readonly movedHead: string | null;
  readonly threadShas: ReadonlyArray<HistoryThreadShas>;
  readonly commitCount: number | null;
  readonly batchId?: string | null;
  readonly pushFix?: { readonly agentId: AgentId };
  readonly pendingMove?:
    | { readonly kind: 'apply'; readonly input: ApplyHistoryRewriteInput }
    | {
        readonly kind: 'restore';
        readonly input: HistoryMountInput & {
          readonly backupRef: string;
          readonly shouldPush: boolean;
          readonly expectedHead: string;
          readonly identity: HistoryIdentity;
        };
      };
  readonly dirtyChoice?: { readonly files: ReadonlyArray<string>; readonly dirtyCount: number };
  readonly savedStash?: {
    readonly sha: string;
    readonly identity: HistoryIdentity;
    readonly expectedHead: string;
    readonly files: ReadonlyArray<string>;
  };
  readonly carriedCount?: number;
  readonly rebaseConflict?: RebaseConflict;
  readonly startedAt?: number;
  readonly updatedAt: number;
};

type RebaseConflict = {
  readonly ontoRef: string | null;
  readonly baseBranch: string;
  readonly head: string | null;
  readonly autoAgentId: AgentId | null;
  readonly isHere?: boolean;
};

export type HistoryAppliedLine = {
  readonly action: HistoryAction;
  readonly text: string;
  readonly sha: string | null;
  readonly target: string | null;
};

export type HistoryAbsorbed = {
  readonly sha: string;
  readonly title: string;
  readonly mode: CombineMode;
};

export type HistoryApplied = {
  readonly before: number;
  readonly after: number;
  readonly lines: ReadonlyArray<HistoryAppliedLine>;
  readonly includes: Readonly<Record<string, ReadonlyArray<string>>>;
  readonly absorbed: Readonly<Record<string, ReadonlyArray<HistoryAbsorbed>>>;
  readonly newShas: ReadonlyArray<string>;
  readonly touchedOnline: number;
  readonly isSameCode: boolean;
  readonly isOnMain: boolean;
  readonly removedFiles: ReadonlyArray<string>;
};

export type HistoryRewriterBinding = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly copyPath: string;
  readonly plan: HistoryPlanArgs;
  readonly origin: HistoryRunOrigin;
  readonly planId: string | null;
  readonly identity: HistoryIdentity;
};

export type BranchPushFix = {
  readonly agentId: AgentId;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly identity: HistoryIdentity;
  readonly isForce: boolean;
  readonly confirmedOnlyOnline: ReadonlyArray<string> | null;
  readonly confirmedRemoteSha: string | null;
  readonly startedAt: number;
};

export type PushFixFollowUp = {
  readonly tone: 'done' | 'failed';
  readonly sentence: string;
};

export type PushFixOutcomeKind = 'pushed' | 'agent_failed' | 'agent_stopped' | 'push_failed';

export type PushFixOutcome = {
  readonly agentId: AgentId;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly kind: PushFixOutcomeKind;
  readonly reason: string | null;
  readonly settledAt: number;
  readonly isClaimed: boolean;
  readonly followUp: PushFixFollowUp | null;
};

export type PushContinuation = {
  readonly agentId: AgentId;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly resume: () => void | Promise<PushFixFollowUp | undefined>;
};

export type BranchPushInput = HistoryMountInput & {
  readonly isForce: boolean;
  readonly confirmedOnlyOnline: ReadonlyArray<string> | null;
  readonly confirmedRemoteSha: string | null;
  readonly isOriginMoved?: boolean;
};

export type OriginOnlyCommit = HistoryRebaseCommit & {
  readonly author: string;
};

export type BranchOriginCheck = {
  readonly remoteSha: string;
  readonly onlyOnline: ReadonlyArray<OriginOnlyCommit>;
};

export type HistoryTarget = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly projectId: ProjectId;
  readonly workspaceId: WorkspaceId | null;
  readonly worktreePath: string;
  readonly branch: string;
  readonly baseBranch: string | null;
  readonly projectName: string;
};

export type HistoryMountInput = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

export type RebaseBranchInput = HistoryMountInput & {
  readonly ontoBranch?: string;
  readonly batchId?: string;
};

export type RebaseBranchOutcome = 'rebased' | 'conflict' | 'stopped' | 'busy';

export type ApplyHistoryRewriteInput = HistoryMountInput & {
  readonly shouldStash?: boolean;
  readonly origin: HistoryRunOrigin;
  readonly planId: string | null;
  readonly newHead: string;
  readonly expectedHead: string;
  readonly map: ReadonlyArray<HistoryShaMove>;
  readonly shouldPush: boolean;
  readonly byAgent: boolean;
  readonly identity: HistoryIdentity;
  readonly summary?: string;
  readonly isTreeEqual?: boolean;
  readonly incorporatedRemoteSha?: string | null;
};

export type ApplyHistoryRewriteOutcome = 'applied' | 'pushed' | 'stopped' | 'busy';

export type StartHistoryRewriterInput = HistoryMountInput & {
  readonly plan: HistoryPlanArgs;
  readonly origin: HistoryRunOrigin;
  readonly planId: string | null;
  readonly note?: string;
  readonly onAccepted?: () => void;
};

export type SettleHistoryRewriterInput = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly assistantText: string;
  readonly hasFailed: boolean;
};

export type HistoryDraft = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly planId: string | null;
  readonly branch: string;
  readonly baseSha: string;
  readonly headSha: string;
  readonly commits: ReadonlyArray<BranchCommit>;
  readonly items: ReadonlyArray<HistoryStep>;
  readonly onto: string | null;
  readonly graph: HistoryGraph | null;
  readonly undo: ReadonlyArray<HistoryDraftPlan>;
  readonly prediction: HistoryPlanPrediction | null;
  readonly isPredicting: boolean;
  readonly loadError: string | null;
};

export type HistoryDraftPlan = {
  readonly items: ReadonlyArray<HistoryStep>;
  readonly onto: string | null;
};

export type EditHistoryDraftInput = HistoryMountInput & {
  readonly items: ReadonlyArray<HistoryStep>;
  readonly onto?: string | null;
};

export type ApplyHistoryDraftInput = HistoryMountInput & {
  readonly shouldPush: boolean;
};

type HistoryLiveEntry = {
  readonly identity: HistoryIdentity;
  readonly backupRef: string;
  readonly head: string;
  readonly threadShas: ReadonlyArray<HistoryThreadShas>;
  readonly reciprocalThreadShas: ReadonlyArray<HistoryThreadShas>;
};

export type HistoryLiveRequest = {
  readonly busySha: string | null;
  readonly identity: HistoryIdentity;
  readonly expectedHead: string;
  readonly direction: 'edit' | 'undo' | 'redo';
  readonly plan: HistoryPlanArgs | null;
  readonly entry: HistoryLiveEntry | null;
};

export type HistoryLiveSession = {
  readonly token: string;
  readonly undo: ReadonlyArray<HistoryLiveEntry>;
  readonly redo: ReadonlyArray<HistoryLiveEntry>;
  readonly isBusy: boolean;
  readonly busySha: string | null;
  readonly error: string | null;
  readonly hasConflict: boolean;
  readonly shouldStashFiles: boolean;
  readonly pending: HistoryLiveRequest | null;
};

export type ChangeLiveHistoryInput = HistoryMountInput & {
  readonly items?: ReadonlyArray<HistoryStep>;
  readonly onto?: string | null;
  readonly sha?: string;
  readonly direction?: 'undo' | 'redo';
  readonly shouldRetry?: boolean;
  readonly shouldStash?: boolean;
};
