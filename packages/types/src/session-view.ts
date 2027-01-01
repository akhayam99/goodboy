import type { PullRequestStateKind } from './github';
import type { PullRequestHost } from './pull-request';

export type SessionSortKey = 'needsYou' | 'updatedAt' | 'goal' | 'createdAt';

export type SessionGroupKey = 'none' | 'pr' | 'stage' | 'project';

export type SessionViewPrefs = Readonly<{
  sort: SessionSortKey;
  group: SessionGroupKey;
  isArchivedShown: boolean;
  isFoldOpen: boolean;
  statusFilter: ReadonlyArray<SessionStage>;
}>;

export type PersistedSessionViewPrefs = SessionViewPrefs & Readonly<{ v: 3 }>;

export type SessionStage = 'attention' | 'running' | 'review' | 'building' | 'done';

export type SessionAttentionReason =
  | 'agent-error'
  | 'push-failed'
  | 'open-question'
  | 'fix-needs-you'
  | 'fix-couldnt-fix'
  | 'unread-reply'
  | 'ci-failed'
  | 'changes-requested'
  | 'pr-queued'
  | 'pr-approved'
  | 'needs-approval'
  | 'plan-approval'
  | 'run-stopped'
  | 'run-paused-at-limit'
  | 'run-waits-for-go'
  | 'auto-needs-you'
  | 'slack-reply-waiting'
  | 'browser-ask';

export type SessionPrFetchState = 'unknown' | 'unreachable' | 'refused' | 'known';

export type SessionRequestMark = Readonly<{
  key: string;
  number: number;
  state: PullRequestStateKind;
  host?: PullRequestHost;
}>;

export type SessionStageInfo = Readonly<{
  stage: SessionStage;
  reason: string;
  shortReason?: string;
  addsFact: boolean;
  attention: SessionAttentionReason | null;
  attentionSince?: number | null;
  prState: PullRequestStateKind | null;
  isRunning?: boolean;
  runningCount?: number;
  otherReasons?: ReadonlyArray<SessionAttentionReason>;
  openQuestionCount?: number;
  unsentAnswerCount?: number;
  unreadCount?: number;
  unreadFrom?: string;
  fixNeedsYouCount?: number;
  fixCouldntFixCount?: number;
  pushFailedCount?: number;
  noteNeedsYouCount?: number;
  noteCouldntFixCount?: number;
  requests?: ReadonlyArray<SessionRequestMark>;
  mergedRequests?: number;
  countedRequests?: number;
  shareWords?: string | null;
}>;

export type SessionPrGroup =
  'not-open' | 'draft' | 'reviewable' | 'reviewed' | 'queued' | 'closed' | 'merged';
