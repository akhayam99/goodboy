import type { AttachmentState, AutoLevel } from '@goodboy/core/auto';
import type {
  AutoArtifactLedgerRow,
  AutoDelegation,
  AutoGrant,
  AutoOutcome,
  AutoRunSlots,
  AutoTree,
} from '@goodboy/db';
import type { UnansweredRequest } from '@goodboy/db/unanswered-request';
import type {
  AutoBudgetFacts,
  GuideCheck,
  GuideDeviation,
  GuideStep,
  MountNote,
  OutcomeLine,
} from '@goodboy/core/auto';
import type { AgentId, MessageAttachment, ProviderRunId, SessionId } from '@goodboy/types';

export type AutoAttachmentView = Readonly<{
  id: string;
  fileName: string;
  state: AttachmentState;
}>;

export type AutoTreeView = Readonly<{
  tree: AutoTree;
  delegations: ReadonlyArray<AutoDelegation>;
  runSlots: AutoRunSlots;
  preparingMountIds?: ReadonlyArray<string>;
  hiddenChildIds: ReadonlyArray<AgentId>;
  artifacts: ReadonlyArray<AutoArtifactLedgerRow>;
  budget: AutoBudgetFacts | null;
  pendingRefusal: AutoPendingRefusal | null;
  breaker?: AutoBreaker | null;
  refusals?: ReadonlyArray<AutoRefusal>;
  hold?: AutoHold | null;
  mergedHold?: AutoMergedHold | null;
  guide?: AutoGuideView | null;
  pendingMessages: ReadonlyArray<AutoPendingMessage>;
  claimedMessages?: ReadonlyArray<AutoPendingMessage>;
  readMessages?: ReadonlyArray<AutoReadMessage>;
  requests?: ReadonlyArray<AutoReadMessage>;
  askTimes?: ReadonlyArray<number>;
  sentChange?: AutoSentChange | null;
  droppedMessageIds: ReadonlyArray<string>;
  deliveredResults: ReadonlyArray<AutoDeliveredResult>;
  rootAsk: string | null;
  level?: AutoLevel;
  grantAsks?: ReadonlyArray<AutoGrant>;
  launchSnapshots?: Readonly<Record<string, unknown>>;
  attachments?: ReadonlyArray<AutoAttachmentView>;
  unanswered?: ReadonlyArray<UnansweredRequest>;
}>;

export type AutoDeliveredArtifact = Readonly<{
  artifactId: string;
  kind: string;
  title: string;
  revision: number | null;
}>;

export type AutoDeliveredResult = Readonly<{
  runId: ProviderRunId;
  delegationId: string;
  childAgentId: AgentId;
  role: string;
  provider: string | null;
  model: string | null;
  outcome: AutoOutcome;
  summary: string | null;
  outcomeLine: OutcomeLine | null;
  artifacts: ReadonlyArray<AutoDeliveredArtifact>;
}>;

export type AutoMergedHoldMessage = Readonly<{
  rowId: string;
  text: string;
  hasAttachments: boolean;
}>;

export type AutoMergedHold = Readonly<{
  messages: ReadonlyArray<AutoMergedHoldMessage>;
  endedAs: 'merged' | 'closed';
  endedNumbers: ReadonlyArray<number>;
}>;

export type AutoHold = Readonly<{
  reason: string;
  suggestion: string | null;
  suggestionId?: string | null;
}>;

export type AutoGuideView = Readonly<{
  workflowId: string;
  name: string;
  check: GuideCheck;
  steps: ReadonlyArray<GuideStep>;
  deviations: ReadonlyArray<GuideDeviation>;
}>;

export type AutoPendingRefusal = Readonly<{
  action: string;
  code: string;
  roles: ReadonlyArray<string>;
  mount?: MountNote;
}>;

export type AutoBreaker = Readonly<{
  reasons: ReadonlyArray<string>;
}>;

export type AutoRefusal = Readonly<{
  rowId: string;
  createdAt: number;
  runId: string;
  readByRunId: string | null;
  action: string;
  code: string;
  roles: ReadonlyArray<string>;
}>;

export type AutoPendingMessage = Readonly<{
  rowId: string;
  createdAt: number;
  text: string;
  images: ReadonlyArray<MessageAttachment>;
  joinKey?: string;
  noteText?: string | null;
}>;

export type AutoSentChange = Readonly<{
  artifactId: string;
  revision: number;
  isChange: boolean;
}>;

export type AutoReadMessage = Readonly<{
  rowId: string;
  createdAt: number;
  text: string;
  turn: number;
}>;

export type AutoViewState = {
  readonly autoTreeViews: Readonly<Record<SessionId, ReadonlyArray<AutoTreeView>>>;
  readonly autoClockAt: number;
};

export const autoViewInitialState: AutoViewState = {
  autoTreeViews: {},
  autoClockAt: 0,
};
