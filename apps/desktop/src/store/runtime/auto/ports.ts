import type { PlacePorts } from './mount/placePorts';
import type { AutoMergeNow } from '@goodboy/core/review-source';
import type { PullRequestEnd } from './branchFacts/pullRequestEnd';
import type { RangeCommit } from '../../../features/worktree/rangeCommit';
import type {
  AutoDelegationRole,
  AutoJobName,
  BranchFacts,
  CheckReport,
  HostAction,
  HostActionOutcome,
  KnownPullRequest,
  LeadEditPart,
  MountNote,
  MountSnapshot,
  PickableMount,
  RemoteRead,
} from '@goodboy/core/auto';
import type { ExtractedScribeText } from '@goodboy/core/context';
import type { WorkflowRoutingWireFields } from '@goodboy/core/orchestrator';
import type {
  Candidate,
  CandidateCause,
  ModelFamily,
  ProviderAvailabilityState,
  ProviderFailureClass,
} from '@goodboy/core/providers';
import type { AutoDelegation } from '@goodboy/db';
import type {
  AgentId,
  AgentStoppedBy,
  AutoAttemptId,
  AutoDelegationId,
  AutoTreeId,
  LeadEditFile,
  MessageAttachment,
  PrMergeMethod,
  ProjectId,
  ProviderId,
  SessionId,
  WorkflowModelPick,
  WorkflowRoutingLock,
} from '@goodboy/types';

export type AgentGrant = Readonly<{
  agentId: AgentId;
  treeId: AutoTreeId;
  generation: number;
  workspaceId: string;
  sessionId: SessionId;
  runId: string;
}>;

export type AgentCommand = Readonly<{
  verb: string;
  args: Readonly<Record<string, unknown>>;
  grant: AgentGrant;
}>;

export type BridgeOutcome = Readonly<{
  isOk: boolean;
  error?: string;
  code?: string;
  data?: unknown;
  mount?: MountNote;
}>;

export type RoutedModelRef = Readonly<{
  provider: string;
  model: string;
}>;

export type RoutingRequest = Readonly<{
  sessionId: SessionId;
  role: AutoDelegationRole;
  fields: WorkflowRoutingWireFields;
  promptText: string;
  stepLock?: WorkflowRoutingLock | null;
  agentLock?: WorkflowModelPick | null;
  writerFamily?: ModelFamily | null;
  failedStarts?: ReadonlyArray<ProviderId>;
  isInBrowser: boolean;
  notedNoAccess?: ReadonlyArray<RoutedModelRef>;
  ignoredEffort?: string;
  isModelNamed?: boolean;
  askedModel?: string;
  namedPick?: Readonly<{ provider: ProviderId; key: string }>;
}>;

export type RoutingProposalFate = 'kept' | 'adjusted' | 'replaced' | 'none';

export type RoutingSource = 'lead' | 'pin' | 'rule' | 'fallback' | 'lock';

export type RoutingOutcome =
  | Readonly<{
      kind: 'ready';
      provider: string;
      model: string;
      effort: string | null;
      reason: string;
      proposal: RoutingProposalFate;
      source?: RoutingSource;
      cause?: CandidateCause | null;
      candidates?: ReadonlyArray<Candidate>;
      weight?: string;
      effortAsked?: string | null;
      effortIgnored?: string;
    }>
  | Readonly<{
      kind: 'blocked';
      code: 'no_provider';
      message: string;
      cause?: CandidateCause | null;
    }>;

type LoadMountsParams = Readonly<{
  sessionId: SessionId;
}>;

type ReadBranchLinesParams = Readonly<{
  sessionId: SessionId;
  mounts: ReadonlyArray<PickableMount>;
}>;

type ReadDeniedCallsParams = Readonly<{
  agentId: AgentId;
  runId: string;
}>;

export type TurnExit = 'ok' | 'error' | 'cancelled';

export type AutoTurnEnded = Readonly<{
  treeId: AutoTreeId;
  generation: number;
  runId: string;
  deliveryId: string;
  agentId: AgentId;
  assistantText: string;
  exit: TurnExit;
  costUsd: number | null;
  atLeastUsd?: number;
}>;

export type StartAutoTurnParams = Readonly<{
  treeId: AutoTreeId;
  agentId: AgentId;
  sessionId: SessionId;
  generation: number;
  runId: string;
  deliveryId: string;
  rowIds?: ReadonlyArray<string>;
  text: string;
  resumeText?: string;
  movedText?: string;
  titleText?: string;
  ownText?: string;
  images?: ReadonlyArray<MessageAttachment>;
  permissionOnceAllows?: ReadonlyArray<string>;
  onEnded: (ended: AutoTurnEnded) => void;
}>;

export type TurnStartOutcome =
  | Readonly<{ kind: 'started'; runId: string }>
  | Readonly<{ kind: 'duplicate'; runId: string }>
  | Readonly<{ kind: 'refused'; message: string }>;

export type DeliveryRun = Readonly<{
  runId: string;
  isLive: boolean;
}>;

export type LookupDeliveryRunParams = Readonly<{
  deliveryId: string;
}>;

export type EnsureChildAgentParams = Readonly<{
  delegation: AutoDelegation;
  sessionId: SessionId;
  parentAgentId: AgentId;
}>;

export type ChildMountTarget = Readonly<{
  mountId: string;
  mountRevision: number;
  worktreePath: string;
}>;

export type ChildTurnEnded = Readonly<{
  treeId: AutoTreeId;
  generation: number;
  delegationId: AutoDelegationId;
  attemptId: AutoAttemptId;
  runId: string;
  childAgentId: AgentId;
  sessionId: SessionId;
  earlierRunIds?: ReadonlyArray<string>;
  assistantText: string;
  exit: TurnExit;
  failure?: string;
  providerFailure?: ProviderFailureClass;
  costUsd: number | null;
  filesTouched: ReadonlyArray<string>;
  durationMs: number;
}>;

export type StartChildTurnParams = Readonly<{
  treeId: AutoTreeId;
  generation: number;
  delegationId: AutoDelegationId;
  attemptId: AutoAttemptId;
  childAgentId: AgentId;
  sessionId: SessionId;
  role: AutoDelegationRole;
  routedModel?: Readonly<{ provider: ProviderId; model: string }>;
  permissionOnceAllows?: ReadonlyArray<string>;
  text: string;
  images?: ReadonlyArray<MessageAttachment>;
  mountTarget: ChildMountTarget;
  runId: string;
  captureMode: 'new' | 'revise';
  briefVersion?: number;
  isStillLive: () => Promise<boolean>;
  onEnded: (ended: ChildTurnEnded) => void;
}>;

export type ChildStartOutcome =
  | Readonly<{ kind: 'started'; runId: string }>
  | Readonly<{ kind: 'duplicate'; runId: string }>
  | Readonly<{ kind: 'refused'; reason: 'lease_busy' | 'kickoff_failed'; message: string }>;

export type ReadMountSnapshotParams = Readonly<{
  worktreePath: string;
}>;

export type ReadCommittedFilesParams = Readonly<{
  worktreePath: string;
  base: string;
  head: string;
}>;

export type ReadHostChangesParams = Readonly<{
  sessionId: SessionId;
  worktreePath: string;
  branch: string;
  head: string;
}>;

export type HostChanges = Readonly<{
  paths: ReadonlyArray<string>;
  patch: string;
}>;

export type IsAncestorParams = Readonly<{
  worktreePath: string;
  sha: string;
  head: string;
}>;

export type ReadCommitRangeParams = Readonly<{
  worktreePath: string;
  base: string;
  head: string;
}>;

export type ReadOwnPatchParams = Readonly<{
  sessionId: SessionId;
  worktreePath: string;
  head: string;
}>;

export type ReadReviewPatchParams = Readonly<{
  sessionId: SessionId;
  worktreePath: string;
}>;

export type ReadRemoteHeadParams = Readonly<{
  worktreePath: string;
  branch: string | null;
}>;

export type ReadBranchFactsParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
  worktreePath: string;
  branch: string | null;
}>;

export type BranchFactsParts = Omit<BranchFacts, 'mountLabel'>;

export type ReadKnownPullRequestParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
  branch: string;
}>;

export type AutoCheckScript = Readonly<{
  id: string;
  name: string;
}>;

export type AutoCheckList = Readonly<{
  scripts: ReadonlyArray<AutoCheckScript>;
  missing: ReadonlyArray<string>;
}>;

export type ListChecksParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
}>;

export type RunCheckParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
  worktreePath: string;
  check: AutoCheckScript;
  timeoutMs: number;
}>;

export type CancelRunParams = Readonly<{
  sessionId: SessionId;
  agentId: AgentId;
  by?: Extract<AgentStoppedBy, 'you' | 'auto'>;
}>;

export type CancelRunOutcome = Readonly<{
  outcome: 'exited' | 'still_running' | 'failed';
}>;

export type ReadRunOutcomeParams = Readonly<{
  runId: string;
  agentId: AgentId;
  sessionId: SessionId;
}>;

export type RunOutcome = Readonly<{
  assistantText: string;
  exit: TurnExit;
  costUsd: number | null;
}>;

type IsRunLiveParams = Readonly<{
  runId: string;
}>;

export type PublishScribeParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
  agentId: AgentId;
  output: ExtractedScribeText;
  sha: string | null;
  isDraft: boolean;
}>;

export type PerformHostActionParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
  action: HostAction;
  key: string;
  isConfirmed?: boolean;
}>;

export type AutoMergeRefusalParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
}>;

export type TurnOnAutoMergeParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
  number: number;
  method: PrMergeMethod;
  sha: string;
}>;

export type TurnOnAutoMergeOutcome =
  Readonly<{ kind: 'on' }> | Readonly<{ kind: 'off'; message: string }>;

export type AutoMergeTargetParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
  number: number;
  projectId: string | null;
  url: string | null;
}>;

export type ScribePublication =
  | Readonly<{
      kind: 'opened';
      number: number;
      url: string;
      headSha?: string | null;
      isKept?: boolean;
    }>
  | Readonly<{ kind: 'failed'; message: string }>;

export type PushBranchParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
  worktreePath: string;
  branch: string;
  sha: string | null;
  leaseSha: string | null;
  isForce: boolean;
}>;

export type PushBranchOutcome =
  | Readonly<{ kind: 'pushed' }>
  | Readonly<{ kind: 'stale'; message: string }>
  | Readonly<{ kind: 'failed'; message: string }>;

type CreateBackupParams = Readonly<{
  worktreePath: string;
  branch: string;
  sha: string;
}>;

export type RestoreBackupParams = Readonly<{
  worktreePath: string;
  branch: string;
  expectedHead: string;
  backupRef: string;
}>;

export type RestoreBackupOutcome =
  Readonly<{ kind: 'restored' }> | Readonly<{ kind: 'blocked'; message: string }>;

export type RefreshSessionArtifactsParams = Readonly<{
  sessionId: SessionId;
}>;

export type MountTaskFoldersParams = Readonly<{
  sessionId: SessionId;
  requested: string | null;
  text: string;
}>;

export type AttachMountParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
}>;

export type AttachMountOutcome =
  Readonly<{ kind: 'attached' }> | Readonly<{ kind: 'failed'; error: string }>;

export type TaskFoldersAdded = Readonly<{
  mounted: ReadonlyArray<string>;
  asked: ReadonlyArray<string>;
  failed: ReadonlyArray<string>;
}>;

export type MountProjectParams = Readonly<{
  sessionId: SessionId;
  name: string;
  branch: string | null;
  reason: string;
  mode: 'mount' | 'allowance' | 'ask';
}>;

export type MountProjectOutcome =
  | Readonly<{ kind: 'mounted'; name: string; branch: string; isExisting?: boolean }>
  | Readonly<{ kind: 'in-folder'; name: string; path: string }>
  | Readonly<{ kind: 'held'; name: string; branch: string; error: string }>
  | Readonly<{ kind: 'ask'; name: string }>
  | Readonly<{ kind: 'failed'; name: string; error: string }>
  | Readonly<{ kind: 'unknown' }>
  | Readonly<{ kind: 'ambiguous' }>;

export type ForkBranchParams = Readonly<{
  sessionId: SessionId;
  projectId: ProjectId;
  branch: string;
  isNameExact?: boolean;
}>;

export type ForkBranchOutcome =
  | Readonly<{ kind: 'forked'; mountId: string; branch: string; isExisting: boolean }>
  | Readonly<{ kind: 'held'; error: string }>
  | Readonly<{ kind: 'failed'; error: string }>;

export type WaitForMountParams = Readonly<{
  mountId: string;
}>;

export type QueueChildMessageParams = Readonly<{
  sessionId: SessionId;
  agentId: AgentId;
  messageId: string;
  text: string;
}>;

export type RetireAsksParams = Readonly<{
  sessionId: SessionId;
  agentId: AgentId;
  job?: AutoJobName | null;
  isHopelessOnly?: boolean;
}>;

export type ReadRunAsksParams = Readonly<{
  sessionId: SessionId;
  agentId: AgentId;
  runId: string;
  job?: AutoJobName | null;
}>;

export type DeniedAsk = Readonly<{
  runId: string;
  toolUseId: string;
  call: string;
  fact?: string;
}>;

export type NoteApprovalParams = Readonly<{
  sessionId: SessionId;
  agentId: AgentId;
  runId: string;
  message: string;
}>;

export type ApplyLeadEditParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
  mountRevision: number;
  worktreePath: string;
  branch: string;
  message: string;
  edits: ReadonlyArray<LeadEditPart>;
  holder: string;
}>;

export type ApplyLeadEditOutcome =
  | Readonly<{
      kind: 'applied';
      sha: string;
      parentSha: string;
      branch: string;
      files: ReadonlyArray<LeadEditFile>;
    }>
  | Readonly<{ kind: 'locked' }>
  | Readonly<{ kind: 'refused'; message: string }>
  | Readonly<{ kind: 'failed'; message: string }>;

export type NoteLeadEditParams = Readonly<{
  sessionId: SessionId;
  agentId: AgentId;
  runId: string;
  mountId: string;
  worktreePath: string;
  summary: string;
  applied: Extract<ApplyLeadEditOutcome, { kind: 'applied' }>;
}>;

export type ReportProviderFailureParams = Readonly<{
  provider: ProviderId;
  failure: ProviderFailureClass;
}>;

export type ReadProviderAvailabilityParams = Readonly<{
  provider: ProviderId;
}>;

export type AskToSignInParams = Readonly<{
  sessionId: SessionId;
  provider: ProviderId;
  title: string;
  body: string;
}>;

export type NoteAgentMovedParams = Readonly<{
  sessionId: SessionId;
  delegation: AutoDelegation;
}>;

export type ReadLentTabParams = Readonly<{
  sessionId: SessionId;
  site: string;
}>;

export type LentTab = Readonly<{
  tabId: string;
  lastActAt: number | null;
  isCovered: boolean;
}>;

export type BrowserTabParams = ReadLentTabParams &
  Readonly<{
    tabId: string;
  }>;

export type OpenBrowserAsk = Readonly<{ askId: string; label: string }>;

export type BrowserAskRead =
  | (OpenBrowserAsk & Readonly<{ kind: 'open' }>)
  | Readonly<{ kind: 'none' | 'gone' | 'forgotten' }>
  | Readonly<{ kind: 'unread'; seen: OpenBrowserAsk | null }>;

export type SiteAnswer = Readonly<{
  site: string;
  answer: 'yes' | 'wide' | 'no';
}>;

export type OfferBrowserStartParams = Readonly<{
  sessionId: SessionId;
  delegationId: string;
  url: string;
  site: string;
  isCovered: boolean;
}>;

export type AutoPorts = PlacePorts &
  Readonly<{
    newId: () => string;
    canWorkInBrowser: () => boolean;
    readLentTab: (params: ReadLentTabParams) => LentTab | null;
    readSiteAnswers: (
      params: Pick<ReadLentTabParams, 'sessionId'>,
    ) => Promise<ReadonlyArray<SiteAnswer> | null>;
    refuseSite: (params: ReadLentTabParams) => Promise<void>;
    readBrowserAsk: (params: BrowserTabParams) => Promise<BrowserAskRead>;
    dropBrowserAsk: (params: BrowserTabParams) => Promise<void>;
    offerBrowserStart: (params: OfferBrowserStartParams) => void;
    reportProviderFailure: (params: ReportProviderFailureParams) => void;
    readProviderAvailability: (params: ReadProviderAvailabilityParams) => ProviderAvailabilityState;
    askToSignIn: (params: AskToSignInParams) => void;
    noteAgentMoved: (params: NoteAgentMovedParams) => void;
    refreshSessionArtifacts: (params: RefreshSessionArtifactsParams) => Promise<void>;
    noteApproval: (params: NoteApprovalParams) => void;
    retireAsks: (params: RetireAsksParams) => ReadonlyArray<DeniedAsk>;
    readRunAsks: (params: ReadRunAsksParams) => Promise<ReadonlyArray<string>>;
    applyLeadEdit: (params: ApplyLeadEditParams) => Promise<ApplyLeadEditOutcome>;
    noteLeadEdit: (params: NoteLeadEditParams) => void;
    loadMounts: (params: LoadMountsParams) => Promise<ReadonlyArray<PickableMount>>;
    readBranchLines?: (params: ReadBranchLinesParams) => Promise<string>;
    readDeniedCalls?: (params: ReadDeniedCallsParams) => ReadonlyArray<string>;
    mountTaskFolders: (params: MountTaskFoldersParams) => Promise<TaskFoldersAdded>;
    attachMount: (params: AttachMountParams) => Promise<AttachMountOutcome>;
    mountProject: (params: MountProjectParams) => Promise<MountProjectOutcome>;
    forkBranch: (params: ForkBranchParams) => Promise<ForkBranchOutcome>;
    waitForMount: (params: WaitForMountParams) => Promise<string | null>;
    resolveRouting: (params: RoutingRequest) => Promise<RoutingOutcome>;
    isPlanApprovalRequired: () => boolean;
    startAutoTurn: (params: StartAutoTurnParams) => Promise<TurnStartOutcome>;
    lookupDeliveryRun: (params: LookupDeliveryRunParams) => Promise<DeliveryRun | null>;
    ensureChildAgent: (params: EnsureChildAgentParams) => Promise<void>;
    startChildTurn: (params: StartChildTurnParams) => Promise<ChildStartOutcome>;
    readMountSnapshot: (params: ReadMountSnapshotParams) => Promise<MountSnapshot | null>;
    readCommittedFiles: (params: ReadCommittedFilesParams) => Promise<ReadonlyArray<string>>;
    readOwnPatch: (params: ReadOwnPatchParams) => Promise<string>;
    isAncestor: (params: IsAncestorParams) => Promise<boolean>;
    readCommitRange: (params: ReadCommitRangeParams) => Promise<ReadonlyArray<RangeCommit>>;
    readCommittedPatch: (params: ReadCommittedFilesParams) => Promise<string>;
    readHostChanges: (params: ReadHostChangesParams) => Promise<HostChanges>;
    readReviewPatch: (params: ReadReviewPatchParams) => Promise<string | null>;
    readRemoteHead: (params: ReadRemoteHeadParams) => Promise<RemoteRead>;
    readBranchFacts: (params: ReadBranchFactsParams) => Promise<BranchFactsParts>;
    readKnownPullRequest: (params: ReadKnownPullRequestParams) => Promise<KnownPullRequest | null>;
    readPullRequestEnded: (params: ReadKnownPullRequestParams) => Promise<PullRequestEnd | null>;
    listChecks: (params: ListChecksParams) => Promise<AutoCheckList>;
    runCheck: (params: RunCheckParams) => Promise<CheckReport['status']>;
    cancelRun: (params: CancelRunParams) => Promise<CancelRunOutcome>;
    queueChildMessage: (params: QueueChildMessageParams) => Promise<boolean>;
    isRunLive: (params: IsRunLiveParams) => Promise<boolean>;
    readRunOutcome: (params: ReadRunOutcomeParams) => Promise<RunOutcome | null>;
    publishScribePullRequest: (params: PublishScribeParams) => Promise<ScribePublication>;
    performHostAction: (params: PerformHostActionParams) => Promise<HostActionOutcome>;
    autoMergeRefusalOf: (params: AutoMergeRefusalParams) => string | null;
    turnOnAutoMerge: (params: TurnOnAutoMergeParams) => Promise<TurnOnAutoMergeOutcome>;
    readAutoMerge: (params: AutoMergeTargetParams) => Promise<AutoMergeNow>;
    cancelAutoMerge: (params: AutoMergeTargetParams) => Promise<void>;
    pushBranch: (params: PushBranchParams) => Promise<PushBranchOutcome>;
    createBackup: (params: CreateBackupParams) => Promise<string>;
    restoreBackup: (params: RestoreBackupParams) => Promise<RestoreBackupOutcome>;
  }>;
