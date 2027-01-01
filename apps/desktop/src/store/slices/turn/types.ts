import type { UserOrigin } from '@goodboy/core/auto';
import type { ProviderFailureClass } from '@goodboy/core/providers';
import type {
  AgentId,
  AttachmentInput,
  HandoffDraft,
  MessageAttachment,
  MountId,
  MountTargetSnapshot,
  ProjectId,
  ProviderId,
  ProviderRunId,
  SessionId,
  TurnProviderOverride,
  UserTurnSentVia,
} from '@goodboy/types';
import type { AnsweredAsk } from '../../../features/permissions/askBatchOf';
import type { OpenPermissionAsk } from '../../../features/permissions/openPermissionAsksOf';
import type { WriteSetEntry } from '../../../features/worktree/writeSetTypes';
export type { SetFn, GetFn } from '../../slice-types';

export type SendTurnResult = Readonly<{
  blockedOverBudget: boolean;
  isWriterLeaseDenied?: boolean;
  isLaneQueued?: boolean;
  isAlreadySent?: boolean;
  isTurnRunning?: boolean;
  isChildBusy?: boolean;
  isBranchHeld?: boolean;
  autoChildRefusal?: AutoChildRefusal;
}>;

export type AutoChildRefusal = 'auto_child_unread' | 'auto_child_off_route' | 'auto_child_changed';

export type TurnRefusal = 'provider_limit' | 'folder_busy' | 'turn_running' | AutoChildRefusal;

export type TurnFailureReason =
  'model_not_available' | 'authentication' | 'app_error' | 'folder_gone';

type TurnSettledInfo = Readonly<{
  runId: ProviderRunId;
  earlierRunIds?: ReadonlyArray<ProviderRunId>;
  assistantText: string;
  hasFailed: boolean;
  failureReason?: TurnFailureReason;
  providerFailure?: ProviderFailureClass;
  wasCancelled: boolean;
  filesTouched: ReadonlyArray<string>;
}>;

export type SendTurnInput = Readonly<{
  sessionId: SessionId;
  agentId?: AgentId;
  mountId?: MountId;
  mountTarget?: MountTargetSnapshot;
  folderTarget?: Readonly<{ projectId: ProjectId; path: string }>;
  resolveCopyPath?: string;
  resolveThreadIds?: ReadonlyArray<string>;
  onStarted?: () => void;
  onWritingUserText?: () => Promise<void>;
  confinedRole?: string;
  runId?: ProviderRunId;
  deliveryId?: string;
  focusArtifactId?: string;
  outboxIds?: ReadonlyArray<string>;
  onSettled?: (settled: TurnSettledInfo) => void;
  captureMode?: 'new' | 'revise';
  briefVersion?: number;
  content: string;
  leadResumeContent?: string;
  leadMovedContent?: string;
  titleSource?: string;
  attachments?: ReadonlyArray<AttachmentInput>;
  storedAttachments?: ReadonlyArray<MessageAttachment>;
  override?: TurnProviderOverride;
  force?: boolean;
  origin?: 'operator' | 'workflow' | 'mount-continuation' | 'delegation';
  rowOrigin?: UserOrigin;
  isPermissionNo?: boolean;
  userText?: string;
  ownText?: string;
  retryOf?: ProviderRunId;
  handoff?: HandoffDraft;
  sentVia?: UserTurnSentVia;
  permissionOnceAllows?: ReadonlyArray<string>;
  resolvedAsks?: ResolvedAsks;
  retry?: Readonly<{
    attempt: number;
    provider: ProviderId;
    model: string;
    attachmentRefs: ReadonlyArray<MessageAttachment>;
    isSessionLost?: boolean;
  }>;
}>;

export type ResolvedAsks = Readonly<{
  denied: ReadonlyArray<OpenPermissionAsk>;
  held: ReadonlyArray<AnsweredAsk>;
}>;

export type WithInput = Readonly<{ input: SendTurnInput }>;

export type TurnLease = {
  path: string | null;
  holder: AgentId | null;
  token: string | null;
  attemptId: string | undefined;
  writeSet: ReadonlyArray<WriteSetEntry>;
  writeSetHolder: AgentId | null;
};

export type TurnProgress = {
  hasSpawned: boolean;
  hasCalledTool: boolean;
  assistantText: string;
  providerThreadId: string | null;
  receivedProviderError: boolean;
  receivedStreamError: boolean;
  lastError: unknown;
  readonly accountId: string;
  readonly plan: string | null;
  streamFailure: string | null;
  failureReason: TurnFailureReason | null;
  isCopyMissing: boolean;
  providerFailure: ProviderFailureClass | null;
  turnWasCancelled: boolean;
  readonly filesTouchedThisTurn: Set<string>;
  readonly editedPathsThisTurn: Set<string>;
};

export type TurnPhase<T> =
  Readonly<{ isDone: false; value: T }> | Readonly<{ isDone: true; result: SendTurnResult }>;

export type TurnPhaseValue<F extends (...args: never[]) => Promise<TurnPhase<unknown>>> = Extract<
  Awaited<ReturnType<F>>,
  { isDone: false }
>['value'];
