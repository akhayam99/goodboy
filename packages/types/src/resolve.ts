import type { AgentId, ProjectId, SessionId } from './ids';
import type { MountTargetSnapshot } from './mount';
import type { AgentSourceKind } from './workflow';
import type { BranchCommit } from './worktree';
import type { ResolveCommitStyle } from './settings';

export type ResolveThreadState =
  'open' | 'working' | 'needs_answer' | 'fixed' | 'answered' | 'failed' | 'publishing' | 'closed';
export type ResolveStage =
  | 'new'
  | 'working'
  | 'asking'
  | 'proposed'
  | 'approved'
  | 'publishing'
  | 'failed'
  | 'parked'
  | 'resolved';
export type ResolveAttemptPhase =
  'queued' | 'running' | 'waiting' | 'finished' | 'failed' | 'cancelled';
export const RESOLVE_FAILURE_CAUSES = [
  'start_failed',
  'provider_error',
  'spend_cap',
  'stopped',
  'app_closed',
  'accept_conflict',
  'worktree_missing',
  'capture_failed',
  'no_result',
  'needs_a_run',
  'app_error',
  'copy_missing',
] as const;
export type ResolveFailureCause = (typeof RESOLVE_FAILURE_CAUSES)[number];
export type ResolveThread = Readonly<{
  id: string;
  sessionId: SessionId;
  projectId: ProjectId | null;
  prNumber: number | null;
  threadId: string;
  originKind: AgentSourceKind;
  diffCommentId: string | null;
  state: ResolveThreadState;
  stage: ResolveStage;
  stateReason: string | null;
  revision: number;
  generation: number;
  reopenedFromThreadId: string | null;
  activeAttemptId: string | null;
  disposition: 'fix' | 'reply' | 'no_change' | null;
  replyDraft: string | null;
  commitShas: ReadonlyArray<string> | null;
  fixupOfSha: string | null;
  replacesSha: string | null;
  question: string | null;
  replyPostedAt: number | null;
  replyId: string | null;
  githubResolved: boolean | null;
  closedAt: number | null;
  closedSource: 'goodboy' | 'github' | null;
  createdAt: number;
  updatedAt: number;
  sourceKind?: ResolveSourceKind;
  providerThreadId?: string | null;
}>;

export type ResolveAttempt = Readonly<{
  id: string;
  sessionId: SessionId;
  agentId: AgentId;
  prNumber: number | null;
  threadIds: ReadonlyArray<string>;
  provider: string;
  model: string;
  effort: string | null;
  instructions: string | null;
  humanInstructions?: string | null;
  phase: ResolveAttemptPhase;
  mountTarget: MountTargetSnapshot | null;
  startedAt: number | null;
  endedAt: number | null;
  error: string | null;
  failureCause?: ResolveFailureCause | null;
  createdAt: number;
  batchId: string | null;
  launchId?: string | null;
  retryOfLaunchId?: string | null;
  copyPath: string | null;
  launchChoice: ResolveLaunchChoice | null;
}>;

export const RESOLVE_LAUNCH_MODES = ['apply', 'propose'] as const;
export type ResolveLaunchMode = (typeof RESOLVE_LAUNCH_MODES)[number];

export type ResolveLaunchChoice = Readonly<{
  mode?: ResolveLaunchMode;
  provider: string | null;
  model: string | null;
  effort: string | null;
  commitStyle: ResolveCommitStyle | null;
  hint: string | null;
}>;

export type ResolveBatch = Readonly<{
  id: string;
  sessionId: SessionId;
  threadIds: ReadonlyArray<string>;
  launchChoice: ResolveLaunchChoice;
  createdAt: number;
}>;

export type ResolveThreadGitState =
  'local' | 'on_origin' | 'fixed_elsewhere' | 'folded' | 'missing';

export type ResolveSourceKind = 'github' | 'gitlab' | 'bitbucket' | 'local';

export type ResolveVerdictKind = 'fixed_elsewhere' | 'obsolete' | 'refix';

export type ResolveVerdict = Readonly<{
  kind: ResolveVerdictKind;
  evidence: string;
  sha: string | null;
  checkedAt: number;
}>;

export type ResolveSourceChange = Readonly<{
  body: string;
  author: string | null;
  fingerprint: string;
  seenAt: number;
}>;

export type ResolveSourceSnapshot = Readonly<{
  body: string;
  author: string | null;
  fingerprint: string;
  seenAt: number;
  replyIds: ReadonlyArray<string>;
  changed: ResolveSourceChange | null;
}>;

export type ResolveThreadFacts = Readonly<{
  threadId: string;
  gitState: ResolveThreadGitState | null;
  verdict: ResolveVerdict | null;
  sourceSnapshot: ResolveSourceSnapshot | null;
  sourceKind: ResolveSourceKind;
  providerThreadId: string | null;
}>;

export type ResolveQueueApprovalState = 'none' | 'accepted' | 'deferred' | 'wont_fix';

export type ResolveQueueItem = Readonly<{
  id: string;
  sessionId: SessionId;
  threadId: string;
  generation: number;
  reopenedFromItemId: string | null;
  candidateRevision: number;
  approvalState: ResolveQueueApprovalState;
  approvedRevision: number | null;
  approvedReplyHash: string | null;
  integratedSha: string | null;
  deferredAt: number | null;
  deliveredAt: number | null;
  supersededAt: number | null;
  createdAt: number;
  updatedAt: number;
}>;

export type ResolveQueueItemWithThread = Readonly<{
  item: ResolveQueueItem;
  thread: ResolveThread;
}>;

export type ResolveCandidateState = 'building' | 'ready' | 'integrated' | 'stale' | 'discarded';

export type ResolveCandidate = Readonly<{
  id: string;
  sessionId: SessionId;
  revision: number;
  baseSha: string;
  candidateSha: string;
  worktreePath: string;
  mountTarget: MountTargetSnapshot | null;
  state: ResolveCandidateState;
  integratedSha: string | null;
  createdAt: number;
  updatedAt: number;
}>;

export type ResolveCandidateItem = Readonly<{
  candidateId: string;
  queueItemId: string;
  itemRevision: number;
}>;

export type ResolveCheckOutcome = 'passed' | 'failed' | 'errored';
export type ResolveCheckBreadth = 'scoped' | 'full';

export type ResolveCheckRun = Readonly<{
  id: string;
  sessionId: SessionId;
  candidateId: string;
  command: string;
  testIdentity: string | null;
  breadth: ResolveCheckBreadth;
  baseTree: string;
  candidateTree: string | null;
  acceptedSet: ReadonlyArray<string>;
  outcome: ResolveCheckOutcome;
  exitCode: number;
  durationMs: number;
  logRef: string | null;
  createdAt: number;
}>;

export type ResolveUncapturedWorkReason = 'quarantine_failed' | 'worktree_unavailable';

export type ResolveUncapturedWork = Readonly<{
  candidateId: string;
  worktreePath: string;
  baseSha: string;
  head: string;
  reason: ResolveUncapturedWorkReason;
  detail: string | null;
}>;

export type ResolvePublicationPhase =
  | 'previewed'
  | 'confirmed'
  | 'pushing'
  | 'pushed'
  | 'posting'
  | 'finished'
  | 'failed'
  | 'cancelled';

export type ResolvePublicationReplyPhase =
  'pending' | 'sending' | 'posted' | 'uncertain' | 'skipped';
export type ResolvePublicationResolvePhase =
  'pending' | 'resolving' | 'resolved' | 'uncertain' | 'skipped';

export type ResolvePublication = Readonly<{
  id: string;
  sessionId: SessionId;
  repo: string;
  prNumber: number;
  branch: string;
  targetRef: string;
  localHead: string;
  remoteHead: string | null;
  commitShas: ReadonlyArray<string>;
  candidateIds: ReadonlyArray<string>;
  approvedItemIds: ReadonlyArray<string>;
  requiresPush: boolean;
  mountTarget: MountTargetSnapshot | null;
  phase: ResolvePublicationPhase;
  pushedHead: string | null;
  confirmedAt: number | null;
  completedAt: number | null;
  holder: string | null;
  heartbeatAt: number | null;
  error: string | null;
  createdAt: number;
}>;

export type ResolvePublicationThread = Readonly<{
  publicationId: string;
  threadId: string;
  revision: number;
  priorState: ResolveThreadState;
  sourceFingerprint: string | null;
  operationId: string;
  replyBody: string | null;
  replyPhase: ResolvePublicationReplyPhase;
  replyId: string | null;
  replyAttemptedAt: number | null;
  replyPostedAt: number | null;
  resolvePhase: ResolvePublicationResolvePhase;
  resolvedAt: number | null;
  error: string | null;
}>;

export type PublicationBlocker =
  | 'uncaptured_work'
  | 'unapproved_commit'
  | 'dirty_tree'
  | 'writer_busy'
  | 'publication_in_progress'
  | 'missing_commit'
  | 'remote_moved'
  | 'no_branch'
  | 'no_target';

export type ResolvePublicationExclusion = Readonly<{
  threadId: string;
  reason: 'needs_you' | 'working' | 'not_ready';
}>;

export type ResolvePublicationDriftKind =
  'mount_changed' | 'branch_moved' | 'remote_moved' | 'comment_changed' | 'approval_withdrawn';

export type ResolvePublicationDrift = Readonly<{
  kind: ResolvePublicationDriftKind;
  threadId: string | null;
  before: string;
  after: string;
}>;

export type ResolvePublicationPreview = Readonly<{
  publicationId: string | null;
  repo: string | null;
  prNumber: number;
  branch: string;
  localHead: string;
  remoteHead: string | null;
  requiresPush: boolean;
  frozenAt: number;
  commits: ReadonlyArray<BranchCommit & { readonly threadIds: ReadonlyArray<string> }>;
  unapproved: ReadonlyArray<BranchCommit>;
  earlierCommits?: ReadonlyArray<BranchCommit>;
  replies: ReadonlyArray<{
    readonly threadId: string;
    readonly body: string;
    readonly revision: number;
    readonly closes: boolean;
  }>;
  notes: ReadonlyArray<{
    readonly threadId: string;
    readonly revision: number;
    readonly closes: boolean;
  }>;
  excluded: ReadonlyArray<ResolvePublicationExclusion>;
  drift: ReadonlyArray<ResolvePublicationDrift>;
  blocker: PublicationBlocker | null;
}>;
