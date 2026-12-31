import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type MountId,
  type ProviderId,
  type SessionAttentionReason,
  type SessionId,
  type WorkflowRunId,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';
import { isJsonRecord, parseJsonColumn } from '../shared/parseJsonColumn';

export type NotificationSeverity = 'success' | 'info' | 'warning' | 'error';
export type NotificationKind =
  | 'session-created'
  | 'session-deleted'
  | 'summarizer-success'
  | 'summarizer-degraded'
  | 'agent-auto-spawn'
  | 'pr-created'
  | 'workspace-deleted'
  | 'workspace-merged'
  | 'project-adopted'
  | 'boundary-drift'
  | 'branch-changed'
  | 'budget-cap'
  | 'title-generation'
  | 'provider-connected'
  | 'provider-cli-outdated'
  | 'provider-cli-updated'
  | 'provider-stand-in'
  | 'orphan-worktrees'
  | 'storage-reclaimable'
  | 'team'
  | 'error';

type NotificationPlaceReason = SessionAttentionReason | 'pr-opened' | 'history-stopped';

export type NotificationAction =
  | { readonly kind: 'retry-summarizer'; readonly sessionId: SessionId }
  | {
      readonly kind: 'retry-orchestrator';
      readonly sessionId: SessionId;
      readonly workflowRunId: WorkflowRunId;
    }
  | {
      readonly kind: 'retry-step-summary';
      readonly sessionId: SessionId;
      readonly agentId: AgentId;
    }
  | {
      readonly kind: 'open-agent';
      readonly sessionId: SessionId;
      readonly agentId: AgentId;
    }
  | {
      readonly kind: 'continue-agent';
      readonly sessionId: SessionId;
      readonly agentId: AgentId;
    }
  | { readonly kind: 'open-budget'; readonly sessionId: SessionId | null }
  | { readonly kind: 'open-orphan-worktrees'; readonly workspaceId: WorkspaceId }
  | {
      readonly kind: 'open-storage';
      readonly filter?: 'review' | 'in-use' | 'kept';
      readonly workspaceId?: WorkspaceId;
    }
  | { readonly kind: 'retry-publication'; readonly sessionId: SessionId }
  | { readonly kind: 'retry-update' }
  | { readonly kind: 'retry-notification-scope'; readonly scope: 'workspace' | 'all' }
  | { readonly kind: 'update-provider-cli'; readonly providerId: ProviderId }
  | { readonly kind: 'open-lens'; readonly sessionId: SessionId; readonly lens: 'scripts' }
  | { readonly kind: 'open-activity'; readonly sessionId: SessionId }
  | {
      readonly kind: 'open-place';
      readonly sessionId: SessionId;
      readonly reason: NotificationPlaceReason;
      readonly mountId: MountId | null;
      readonly subject?: 'note' | 'comment';
    }
  | {
      readonly kind: 'open-settings';
      readonly scope: 'app' | 'workspace' | 'providers' | 'tools';
      readonly section?: string;
      readonly provider?: ProviderId;
      readonly tool?: NotificationSettingsTool;
    }
  | { readonly kind: 'reveal-path'; readonly path: string }
  | {
      readonly kind: 'open-team-thread';
      readonly workspaceId: WorkspaceId;
      readonly channelId: string;
      readonly threadTs: string;
      readonly reasonTs: string;
    }
  | {
      readonly kind: 'open-team-look';
      readonly workspaceId: WorkspaceId;
      readonly channelId: string;
      readonly threadTs: string;
    }
  | { readonly kind: 'retry-push'; readonly sessionId: SessionId; readonly mountId: MountId }
  | { readonly kind: 'retry-action'; readonly retryId: string; readonly label?: string };

type NotificationSettingsTool =
  'bitbucket' | 'github' | 'gitlab' | 'jira' | 'linear' | 'sentry' | 'slack';

export type Notification = {
  readonly id: string;
  readonly ts: IsoDateTime;
  readonly kind: NotificationKind;
  readonly title: string;
  readonly body: string | null;
  readonly severity: NotificationSeverity;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId | null;
  readonly read: boolean;
  readonly action: NotificationAction | null;
  readonly coalesceKey: string | null;
  readonly actedAt: IsoDateTime | null;
};

type NotificationRow = {
  id: string;
  ts: number;
  kind: string;
  title: string;
  body: string | null;
  severity: string;
  session_id: string | null;
  workspace_id: string | null;
  read: number;
  action: string | null;
  coalesce_key: string | null;
  acted_at: number | null;
};

const NOTIFICATION_ACTION_KINDS = {
  'retry-summarizer': true,
  'retry-orchestrator': true,
  'retry-step-summary': true,
  'open-agent': true,
  'continue-agent': true,
  'open-budget': true,
  'open-orphan-worktrees': true,
  'open-storage': true,
  'retry-publication': true,
  'retry-update': true,
  'retry-notification-scope': true,
  'update-provider-cli': true,
  'open-lens': true,
  'open-activity': true,
  'open-place': true,
  'open-settings': true,
  'reveal-path': true,
  'open-team-thread': true,
  'open-team-look': true,
  'retry-push': true,
  'retry-action': true,
} satisfies Record<NotificationAction['kind'], true>;

const isNotificationAction = (value: unknown): value is NotificationAction =>
  isJsonRecord(value) &&
  typeof value.kind === 'string' &&
  Object.hasOwn(NOTIFICATION_ACTION_KINDS, value.kind);

type ActionKindParams = {
  readonly value: string | null;
};

const actionKindOf = ({ value }: ActionKindParams): NotificationAction['kind'] | null => {
  if (value === null) {
    return null;
  }
  const candidate = { kind: value };
  return isNotificationAction(candidate) ? candidate.kind : null;
};

function parseAction(raw: string | null): NotificationAction | null {
  return parseJsonColumn<NotificationAction | null>({
    value: raw,
    isValid: isNotificationAction,
    fallback: null,
  });
}

function serializeAction(action: NotificationAction | null): string | null {
  return action != null ? JSON.stringify(action) : null;
}

function toNotification(row: NotificationRow): Notification {
  return {
    id: row.id,
    ts: new Date(row.ts).toISOString() as IsoDateTime,
    kind: row.kind as NotificationKind,
    title: row.title,
    body: row.body,
    severity: row.severity as NotificationSeverity,
    sessionId: row.session_id ? (row.session_id as SessionId) : null,
    workspaceId: row.workspace_id ? (row.workspace_id as WorkspaceId) : null,
    read: row.read !== 0,
    action: parseAction(row.action),
    coalesceKey: row.coalesce_key,
    actedAt:
      row.acted_at === null
        ? null
        : brandId<IsoDateTime>({ value: new Date(row.acted_at).toISOString() }),
  };
}

export const insertNotification = async (db: Database, n: Notification): Promise<void> => {
  await db.execute(
    `INSERT INTO notifications (id, ts, kind, title, body, severity, session_id, workspace_id, read, action, coalesce_key, acted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      n.id,
      Date.parse(n.ts),
      n.kind,
      n.title,
      n.body ?? null,
      n.severity,
      n.sessionId ?? null,
      n.workspaceId ?? null,
      n.read ? 1 : 0,
      serializeAction(n.action),
      n.coalesceKey,
      n.actedAt === null ? null : Date.parse(n.actedAt),
    ],
  );
};

export const NOTIFICATION_LIST_LIMIT = 200;

const EFFECTIVE_WORKSPACE = `COALESCE(notifications.workspace_id, (SELECT sessions.workspace_id FROM sessions WHERE sessions.id = notifications.session_id))`;

const IN_WORKSPACE = `(${EFFECTIVE_WORKSPACE} IS NULL OR ${EFFECTIVE_WORKSPACE} = ?)`;

export type NotificationCursor = {
  readonly ts: IsoDateTime;
  readonly id: string;
};

type ScopeParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId | null;
};

type ListNotificationsParams = ScopeParams & {
  readonly before?: NotificationCursor | null;
};

type WhereClause = {
  readonly sql: string;
  readonly params: ReadonlyArray<unknown>;
};

type ScopeWhereParams = {
  readonly workspaceId: WorkspaceId | null;
};

const scopeWhere = ({ workspaceId }: ScopeWhereParams): WhereClause =>
  workspaceId == null ? { sql: '1 = 1', params: [] } : { sql: IN_WORKSPACE, params: [workspaceId] };

export const listNotifications = async ({
  db,
  workspaceId,
  before = null,
}: ListNotificationsParams): Promise<ReadonlyArray<Notification>> => {
  const scope = scopeWhere({ workspaceId });
  const beforeTs = before == null ? null : Date.parse(before.ts);
  const cursor: WhereClause =
    before == null
      ? { sql: '1 = 1', params: [] }
      : { sql: '(ts < ? OR (ts = ? AND id < ?))', params: [beforeTs, beforeTs, before.id] };
  const rows = await db.select<NotificationRow>(
    `SELECT * FROM notifications WHERE ${scope.sql} AND ${cursor.sql} ORDER BY ts DESC, id DESC LIMIT ?`,
    [...scope.params, ...cursor.params, NOTIFICATION_LIST_LIMIT],
  );
  return rows.map(toNotification);
};

type TeamAlertsParams = {
  readonly db: Database;
};

export const listTeamAlerts = async ({
  db,
}: TeamAlertsParams): Promise<ReadonlyArray<Notification>> => {
  const rows = await db.select<NotificationRow>(
    "SELECT * FROM notifications WHERE kind = 'team' ORDER BY ts DESC, id DESC",
    [],
  );
  return rows.map(toNotification);
};

export type NotificationCountBucket = {
  readonly severity: NotificationSeverity;
  readonly kind: NotificationKind;
  readonly hasSession: boolean;
  readonly hasAction: boolean;
  readonly actionKind: NotificationAction['kind'] | null;
  readonly isActed: boolean;
  readonly read: boolean;
  readonly inWorkspace: boolean;
  readonly count: number;
};

type NotificationCountRow = {
  severity: string;
  kind: string;
  has_session: number;
  has_action: number;
  action_kind: string | null;
  is_acted: number;
  read: number;
  in_workspace: number;
  count: number;
};

export const countNotifications = async ({
  db,
  workspaceId,
}: ScopeParams): Promise<ReadonlyArray<NotificationCountBucket>> => {
  const inWorkspace = workspaceId == null ? '1' : `CASE WHEN ${IN_WORKSPACE} THEN 1 ELSE 0 END`;
  const rows = await db.select<NotificationCountRow>(
    `SELECT severity, kind,
       CASE WHEN session_id IS NULL THEN 0 ELSE 1 END AS has_session,
       CASE WHEN action IS NULL THEN 0 ELSE 1 END AS has_action,
       json_extract(action, '$.kind') AS action_kind,
       CASE WHEN acted_at IS NULL THEN 0 ELSE 1 END AS is_acted,
       CASE WHEN read = 0 THEN 0 ELSE 1 END AS read,
       ${inWorkspace} AS in_workspace,
       COUNT(*) AS count
     FROM notifications
     GROUP BY severity, kind, has_session, has_action, action_kind, is_acted, read, in_workspace`,
    workspaceId == null ? [] : [workspaceId],
  );
  return rows.map((row) => ({
    severity: row.severity as NotificationSeverity,
    kind: row.kind as NotificationKind,
    hasSession: row.has_session !== 0,
    hasAction: row.has_action !== 0,
    actionKind: actionKindOf({ value: row.action_kind }),
    isActed: row.is_acted !== 0,
    read: row.read !== 0,
    inWorkspace: row.in_workspace !== 0,
    count: row.count,
  }));
};

export const markAllNotificationsRead = async ({ db, workspaceId }: ScopeParams): Promise<void> => {
  const scope = scopeWhere({ workspaceId });
  await db.execute(`UPDATE notifications SET read = 1 WHERE read = 0 AND ${scope.sql}`, [
    ...scope.params,
  ]);
};

type SingleNotificationParams = {
  readonly db: Database;
  readonly id: string;
};

export const markNotificationRead = async ({ db, id }: SingleNotificationParams): Promise<void> => {
  await db.execute('UPDATE notifications SET read = 1 WHERE id = ?', [id]);
};

export const markNotificationUnread = async ({
  db,
  id,
}: SingleNotificationParams): Promise<number> => {
  const { rowsAffected } = await db.execute(
    'UPDATE notifications SET read = 0, acted_at = NULL WHERE id = ?',
    [id],
  );
  return rowsAffected;
};

type ActedParams = {
  readonly db: Database;
  readonly ids: ReadonlyArray<string>;
  readonly at: IsoDateTime;
};

export const markNotificationsActed = async ({ db, ids, at }: ActedParams): Promise<void> => {
  if (ids.length === 0) {
    return;
  }
  const marks = ids.map(() => '?').join(', ');
  await db.execute(
    `UPDATE notifications SET acted_at = ?, read = 1 WHERE acted_at IS NULL AND id IN (${marks})`,
    [Date.parse(at), ...ids],
  );
};

export const deleteNotification = async ({ db, id }: SingleNotificationParams): Promise<void> => {
  await db.execute('DELETE FROM notifications WHERE id = ?', [id]);
};

export const clearAllNotifications = async ({ db, workspaceId }: ScopeParams): Promise<void> => {
  const scope = scopeWhere({ workspaceId });
  await db.execute(`DELETE FROM notifications WHERE ${scope.sql}`, scope.params);
};

type CoalesceKeysParams = {
  readonly db: Database;
  readonly coalesceKeys: ReadonlyArray<string>;
};

export const deleteNotificationsByCoalesceKey = async ({
  db,
  coalesceKeys,
}: CoalesceKeysParams): Promise<void> => {
  if (coalesceKeys.length === 0) {
    return;
  }
  const marks = coalesceKeys.map(() => '?').join(', ');
  await db.execute(`DELETE FROM notifications WHERE coalesce_key IN (${marks})`, [...coalesceKeys]);
};

type OlderOfKeyParams = {
  readonly db: Database;
  readonly keepId: string;
  readonly coalesceKey: string;
};

export const deleteOlderNotificationsOfKey = async ({
  db,
  keepId,
  coalesceKey,
}: OlderOfKeyParams): Promise<void> => {
  await db.execute('DELETE FROM notifications WHERE coalesce_key = ? AND id <> ?', [
    coalesceKey,
    keepId,
  ]);
};

type SettleStaleParams = {
  readonly db: Database;
  readonly nowMs: number;
  readonly launchStampMs: number | null;
  readonly firstPassBeforeMs: number;
};

type Clause = {
  readonly sql: string;
  readonly params: ReadonlyArray<unknown>;
};

const SUMMARIZER_FAILED: Clause = {
  sql: `(title = 'Summarizer failed' AND session_id IS NOT NULL AND EXISTS (
         SELECT 1 FROM telemetry_records t
         WHERE t.session_id = notifications.session_id AND t.kind = 'summarizer'
           AND t.recorded_at > notifications.ts))`,
  params: [],
};

const STEP_SUMMARY_DEGRADED: Clause = {
  sql: `(kind = 'summarizer-degraded' AND coalesce_key LIKE 'step-summary-degraded:%' AND EXISTS (
         SELECT 1 FROM live_agents a
         WHERE a.id = json_extract(notifications.action, '$.agentId')
           AND (a.output_summary IS NULL OR a.output_summary NOT LIKE '[unsummarized step output%')))`,
  params: [],
};

const ORCHESTRATOR_NOTICE: Clause = {
  sql: `(title IN ('Couldn''t read the orchestrator''s reply', 'The orchestrator failed', 'Orchestrated run blocked')
         AND session_id IS NOT NULL AND EXISTS (
           SELECT 1 FROM live_agents a
           WHERE a.session_id = notifications.session_id AND a.started_at > notifications.ts))`,
  params: [],
};

const CONTINUE_AGENT_DONE: Clause = {
  sql: `(json_extract(action, '$.kind') = 'continue-agent' AND EXISTS (
         SELECT 1 FROM live_agents a
         WHERE a.id = json_extract(notifications.action, '$.agentId')
           AND a.status = 'completed' AND a.last_finished_at > notifications.ts))`,
  params: [],
};

type EndedAppParams = {
  readonly launchStampMs: number | null;
};

const endedAppClause = ({ launchStampMs }: EndedAppParams): Clause =>
  launchStampMs === null
    ? { sql: '0', params: [] }
    : {
        sql: `(json_extract(action, '$.kind') IN ('retry-action', 'open-team-look') AND ts < ?)`,
        params: [launchStampMs],
      };

const ENDED_SESSION: Clause = {
  sql: `(session_id IS NOT NULL AND EXISTS (
         SELECT 1 FROM sessions s
         WHERE s.id = notifications.session_id AND (s.archived_at IS NOT NULL OR s.deleted_at IS NOT NULL)))`,
  params: [],
};

const NEWER_DUPLICATE: Clause = {
  sql: `(read = 0 AND coalesce_key IS NOT NULL AND EXISTS (
         SELECT 1 FROM notifications newer
         WHERE newer.coalesce_key = notifications.coalesce_key AND newer.read = 0
           AND (newer.ts > notifications.ts OR (newer.ts = notifications.ts AND newer.id > notifications.id))))`,
  params: [],
};

type FirstPassParams = {
  readonly firstPassBeforeMs: number;
  readonly launchStampMs: number | null;
};

const firstPassClause = ({ firstPassBeforeMs, launchStampMs }: FirstPassParams): Clause =>
  launchStampMs === null
    ? { sql: '0', params: [] }
    : {
        sql: `(severity IN ('error', 'warning') AND ts < ?)`,
        params: [Math.min(firstPassBeforeMs, launchStampMs)],
      };

type AnyOfParams = {
  readonly clauses: ReadonlyArray<Clause>;
};

const anyOf = ({ clauses }: AnyOfParams): Clause => ({
  sql: `(${clauses.map((clause) => clause.sql).join(' OR ')})`,
  params: clauses.flatMap((clause) => clause.params),
});

const DEBT_ACTION: Clause = {
  sql: `(json_extract(action, '$.kind') IN ('retry-summarizer', 'retry-orchestrator', 'retry-step-summary', 'retry-publication', 'retry-update', 'retry-notification-scope', 'retry-push', 'retry-action', 'continue-agent', 'update-provider-cli'))`,
  params: [],
};

export const settleStaleNotifications = async ({
  db,
  nowMs,
  launchStampMs,
  firstPassBeforeMs,
}: SettleStaleParams): Promise<number> => {
  const proven = anyOf({
    clauses: [
      SUMMARIZER_FAILED,
      STEP_SUMMARY_DEGRADED,
      ORCHESTRATOR_NOTICE,
      CONTINUE_AGENT_DONE,
      endedAppClause({ launchStampMs }),
      ENDED_SESSION,
      NEWER_DUPLICATE,
    ],
  });
  const settled = anyOf({
    clauses: [proven, firstPassClause({ firstPassBeforeMs, launchStampMs })],
  });
  const { rowsAffected } = await db.execute(
    `UPDATE notifications SET
       read = 1,
       acted_at = CASE WHEN acted_at IS NULL AND ${DEBT_ACTION.sql} AND ${proven.sql} THEN ? ELSE acted_at END
     WHERE (read = 0 AND ${settled.sql}) OR (acted_at IS NULL AND ${DEBT_ACTION.sql} AND ${proven.sql})`,
    [...proven.params, nowMs, ...settled.params, ...proven.params],
  );
  return rowsAffected;
};
