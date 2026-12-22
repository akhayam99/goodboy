import type { SessionExternalTask } from './workspace';
import type { IsoDateTime, SessionEventId, SessionId } from './ids';
import type { SessionDecisionChange } from './session-decision';

export const SESSION_EVENT_KINDS = [
  'worktree_created',
  'branch_created',
  'branch_switched',
  'branch_deleted',
  'branch_restored',
  'issue_linked',
  'issue_unlinked',
  'pr_created',
  'pr_discovered',
  'pr_ready',
  'pr_approved',
  'pr_merged',
  'pr_closed',
  'workflow_started',
  'workflow_discarded',
  'workflow_restored',
  'workflow_closed',
  'workflow_deleted',
  'decisions_changed',
  'project_materialized',
  'project_materialization_refused',
  'project_materialization_proposed',
  'project_materialization_dismissed',
  'project_detached',
  'external_task_created',
  'rebase_requested',
  'session_archived',
  'session_restored',
  'write_destination_changed',
  'question_dismissed',
  'question_restored',
  'history_rewritten',
  'history_pushed',
  'history_stopped',
  'history_restored',
] as const;

export type SessionEventKind = (typeof SESSION_EVENT_KINDS)[number];

export const MATERIALIZATION_DEFERRAL_CAUSES = ['batch', 'scope'] as const;

export type MaterializationDeferralCause = (typeof MATERIALIZATION_DEFERRAL_CAUSES)[number];

export type SessionEventPayload = Readonly<{
  taskOperation?: {
    readonly id: string;
    readonly before: ReadonlyArray<SessionExternalTask>;
    readonly after: ReadonlyArray<SessionExternalTask>;
  };
  worktreePath?: string;
  branch?: string;
  from?: string;
  to?: string;
  provider?: string;
  identifier?: string;
  title?: string;
  url?: string;
  number?: number;
  workflowName?: string;
  runId?: string;
  added?: number;
  removed?: number;
  replaced?: number;
  withdrawn?: number;
  merged?: number;
  restored?: number;
  decisionChanges?: ReadonlyArray<SessionDecisionChange>;
  consolidatedAfter?: string;
  projectId?: string;
  mountId?: string;
  host?: string;
  repository?: string;
  projectName?: string;
  reason?: string;
  kept?: boolean;
  externalId?: string;
  agentId?: string;
  behind?: number;
  turnRunId?: string;
  deferralCause?: MaterializationDeferralCause;
  questionId?: string;
  planId?: string;
  summary?: string;
  origin?: 'plan' | 'rebase';
  files?: ReadonlyArray<string>;
  isTreeEqual?: boolean;
  prNumber?: number;
  backupRef?: string;
  deletedBranchId?: string;
  onOrigin?: boolean;
  batchId?: string;
  head?: string;
  isByLead?: boolean;
}>;

export type SessionEvent = Readonly<{
  id: SessionEventId;
  sessionId: SessionId;
  kind: SessionEventKind;
  payload: SessionEventPayload | null;
  createdAt: IsoDateTime;
}>;
