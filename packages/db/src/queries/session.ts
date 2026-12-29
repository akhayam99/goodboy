import { CLAUDE_PERMISSION_MODES, FAIL_CLOSED_PERMISSION_MODE, PROVIDER_IDS } from '@goodboy/types';
import { forgetForceAllowedStatement } from './force-allowed';
import { offerSessionContinuationsStatement } from './limit-continuation';
import type {
  ClaudePermissionMode,
  IsoDateTime,
  EffortLevel,
  MountId,
  ProjectId,
  ProviderId,
  Session,
  SessionId,
  SessionProviderPreference,
  TurnState,
  VerbosityLevel,
  WorkflowRun,
  WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';
import { SESSION_WORKFLOW_COLS, toWorkflowRun, type SessionWorkflowRow } from './session-workflow';
import { serializeProviderPool } from './provider-pool-column';
import { isJsonArray, parseJsonColumn } from '../shared/parseJsonColumn';

type SessionRow = {
  id: string;
  workspace_id: string;
  goal: string;
  state_kind: TurnState['kind'];
  last_activity_at: number | null;
  provider_default: string;
  provider_allow_override: number;
  provider_enabled: string | null;
  permission_mode: string | null;
  auto_run: number;
  title_user_edited: number;
  active_project_id: string | null;
  active_mount_id: string | null;
  archived_at: number | null;
  deleted_at: number | null;
  last_opened_at: number | null;
  verbosity: string | null;
  effort: string | null;
  model_override: string | null;
  provider_override: string | null;
  created_at: number;
  updated_at: number;
};

const toState = (
  kind: TurnState['kind'],
  lastActivityAt: number | null,
  updatedAt: number,
): TurnState => {
  const activityAt = new Date(lastActivityAt ?? updatedAt).toISOString() as IsoDateTime;
  return { kind, lastActivityAt: activityAt } as TurnState;
};

const VALID_PROVIDER_IDS: ReadonlySet<string> = new Set(PROVIDER_IDS);

function serializeEnabledProviders(
  providers: ReadonlyArray<ProviderId> | undefined,
): string | null {
  if (!providers || providers.length === 0) {
    return null;
  }
  return JSON.stringify(providers);
}

function parseEnabledProviders(raw: string | null): ReadonlyArray<ProviderId> | undefined {
  const values = parseJsonColumn({ value: raw, isValid: isJsonArray, fallback: [] });
  const providers = values.filter(
    (value): value is ProviderId => typeof value === 'string' && VALID_PROVIDER_IDS.has(value),
  );
  return providers.length > 0 ? providers : undefined;
}

const VALID_PERMISSION_MODES: ReadonlySet<string> = new Set(CLAUDE_PERMISSION_MODES);

const toPermissionMode = (raw: string | null): ClaudePermissionMode => {
  if (raw !== null && VALID_PERMISSION_MODES.has(raw)) {
    return raw as ClaudePermissionMode;
  }
  return FAIL_CLOSED_PERMISSION_MODE;
};

const toProviderPreference = (row: SessionRow): SessionProviderPreference => {
  const defaultProvider: ProviderId = VALID_PROVIDER_IDS.has(row.provider_default)
    ? (row.provider_default as ProviderId)
    : 'anthropic';
  const enabledProviders = parseEnabledProviders(row.provider_enabled);
  return {
    defaultProvider,
    allowTurnOverride: row.provider_allow_override !== 0,
    ...(enabledProviders && { enabledProviders }),
  };
};

const toSession = (
  row: SessionRow,
  contextSlots: Session['contextSlots'],
  workflowRuns: ReadonlyArray<WorkflowRun> = [],
): Session => {
  return {
    id: row.id as SessionId,
    workspaceId: row.workspace_id as WorkspaceId,
    goal: row.goal,
    state: toState(row.state_kind, row.last_activity_at, row.updated_at),
    contextSlots,
    providerPreference: toProviderPreference(row),
    permissionMode: toPermissionMode(row.permission_mode),
    workflowRuns,
    autoRun: row.auto_run !== 0,
    titleUserEdited: row.title_user_edited !== 0,
    ...(row.active_project_id != null && {
      activeProjectId: row.active_project_id as ProjectId,
    }),
    ...(row.active_mount_id != null && {
      activeMountId: row.active_mount_id as MountId,
    }),
    ...(row.archived_at != null && {
      archivedAt: new Date(row.archived_at).toISOString() as IsoDateTime,
    }),
    ...(row.deleted_at != null && {
      deletedAt: new Date(row.deleted_at).toISOString() as IsoDateTime,
    }),
    ...(row.last_opened_at != null && {
      lastOpenedAt: new Date(row.last_opened_at).toISOString() as IsoDateTime,
    }),
    ...(row.verbosity && { verbosity: row.verbosity as 'brief' | 'normal' | 'verbose' }),
    ...(row.effort && {
      effort: row.effort as EffortLevel,
    }),
    ...(row.model_override && { modelOverride: row.model_override }),
    ...(row.provider_override && { providerOverride: row.provider_override }),
    createdAt: new Date(row.created_at).toISOString() as IsoDateTime,
    updatedAt: new Date(row.updated_at).toISOString() as IsoDateTime,
  };
};

async function loadWorkflowsForSession(
  db: Database,
  sessionId: string,
): Promise<ReadonlyArray<WorkflowRun>> {
  const rows = await db.select<SessionWorkflowRow>(
    `SELECT ${SESSION_WORKFLOW_COLS} FROM session_workflows WHERE session_id = ? ORDER BY ordinal ASC`,
    [sessionId],
  );
  return rows.map(toWorkflowRun);
}

export type SessionConfigUpdate = {
  verbosity?: VerbosityLevel | null;
  effort?: EffortLevel | null;
  modelOverride?: string | null;
  providerOverride?: string | null;
  defaultProvider?: ProviderId | null;
  enabledProviders?: ReadonlyArray<ProviderId> | null;
};

export const updateSessionConfig = async (
  db: Database,
  id: SessionId,
  fields: SessionConfigUpdate,
): Promise<void> => {
  const updates: string[] = [];
  const values: unknown[] = [];
  if (fields.verbosity !== undefined) {
    updates.push('verbosity = ?');
    values.push(fields.verbosity);
  }
  if (fields.effort !== undefined) {
    updates.push('effort = ?');
    values.push(fields.effort);
  }
  if (fields.modelOverride !== undefined) {
    updates.push('model_override = ?');
    values.push(fields.modelOverride);
  }
  if (fields.providerOverride !== undefined) {
    updates.push('provider_override = ?');
    values.push(fields.providerOverride);
  }
  if (fields.defaultProvider !== undefined && fields.defaultProvider !== null) {
    updates.push('provider_default = ?');
    values.push(fields.defaultProvider);
    updates.push('provider_override = ?');
    values.push(null);
  }
  if (fields.enabledProviders !== undefined) {
    updates.push('provider_enabled = ?');
    values.push(serializeEnabledProviders(fields.enabledProviders ?? undefined));
  }
  if (updates.length === 0) {
    return;
  }
  values.push(id);
  await db.execute(`UPDATE sessions SET ${updates.join(', ')} WHERE id = ?`, values);
};

const lastActivityAtFor = (state: TurnState, updatedAt: IsoDateTime): number =>
  Date.parse(state.kind === 'idle' ? state.lastActivityAt : updatedAt);

export const insertSession = async (db: Database, session: Session): Promise<void> => {
  await db.transaction({
    statements: [
      {
        sql: `INSERT INTO sessions
      (id, workspace_id, goal, state_kind, last_activity_at, provider_default, provider_allow_override, provider_enabled, permission_mode, auto_run, title_user_edited, active_project_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          session.id,
          session.workspaceId,
          session.goal,
          session.state.kind,
          lastActivityAtFor(session.state, session.updatedAt),
          session.providerPreference.defaultProvider,
          session.providerPreference.allowTurnOverride ? 1 : 0,
          serializeEnabledProviders(session.providerPreference.enabledProviders),
          session.permissionMode,
          session.autoRun ? 1 : 0,
          session.titleUserEdited ? 1 : 0,
          session.activeProjectId ?? null,
          Date.parse(session.createdAt),
          Date.parse(session.updatedAt),
        ],
      },
      ...session.workflowRuns.map((run) => ({
        sql: 'INSERT INTO session_workflows (workflow_run_id, session_id, workflow_id, ordinal, current_step_ordinal, auto_run, goal, title, title_user_edited, provider_pool, rules_snapshot, discarded_at, execution_mode, orchestration_outcome, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        params: [
          run.id,
          session.id,
          run.workflowId,
          run.ordinal,
          run.currentStep,
          run.autoRun ? 1 : 0,
          run.goal ?? null,
          run.title ?? null,
          run.titleUserEdited === true ? 1 : 0,
          serializeProviderPool({ pool: run.providerPool }),
          run.rulesSnapshot === undefined ? null : JSON.stringify(run.rulesSnapshot),
          run.discardedAt != null ? Date.parse(run.discardedAt) : null,
          run.executionMode,
          run.orchestrationOutcome ?? null,
          run.createdAt != null ? Date.parse(run.createdAt) : Date.parse(session.createdAt),
        ],
      })),
    ],
  });
};

export const updateSessionAutoRun = async (
  db: Database,
  id: SessionId,
  autoRun: boolean,
  updatedAt: IsoDateTime,
): Promise<void> => {
  await db.execute('UPDATE sessions SET auto_run = ?, updated_at = ? WHERE id = ?', [
    autoRun ? 1 : 0,
    Date.parse(updatedAt),
    id,
  ]);
};

type UpdateSessionActiveProjectParams = {
  readonly db: Database;
  readonly id: SessionId;
  readonly projectId: ProjectId | null;
};

export const updateSessionActiveProject = async ({
  db,
  id,
  projectId,
}: UpdateSessionActiveProjectParams): Promise<void> => {
  await db.execute('UPDATE sessions SET active_project_id = ? WHERE id = ?', [projectId, id]);
};

type UpdateSessionWriteDestinationParams = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
};

const WRITABLE_MOUNT_CLAUSE = `FROM session_worktrees mount
       WHERE mount.id = ? AND mount.session_id = sessions.id
         AND mount.is_attached = 1 AND mount.worktree_path IS NOT NULL`;

export const updateSessionWriteDestination = async ({
  db,
  sessionId,
  mountId,
}: UpdateSessionWriteDestinationParams): Promise<boolean> => {
  const result = await db.execute(
    `UPDATE sessions
     SET active_mount_id = (SELECT mount.id ${WRITABLE_MOUNT_CLAUSE}),
         active_project_id = (SELECT mount.project_id ${WRITABLE_MOUNT_CLAUSE})
     WHERE id = ?
       AND (? IS NULL OR EXISTS (SELECT 1 ${WRITABLE_MOUNT_CLAUSE}))`,
    [mountId, mountId, sessionId, mountId, mountId],
  );
  return result.rowsAffected > 0;
};

export const updateSessionState = async (
  db: Database,
  id: SessionId,
  state: TurnState,
  updatedAt: IsoDateTime,
): Promise<void> => {
  await db.execute(
    'UPDATE sessions SET state_kind = ?, last_activity_at = ?, updated_at = ? WHERE id = ?',
    [state.kind, lastActivityAtFor(state, updatedAt), Date.parse(updatedAt), id],
  );
};

export const updateSessionPermissionMode = async (
  db: Database,
  id: SessionId,
  permissionMode: ClaudePermissionMode,
  updatedAt: IsoDateTime,
): Promise<void> => {
  await db.execute('UPDATE sessions SET permission_mode = ?, updated_at = ? WHERE id = ?', [
    permissionMode,
    Date.parse(updatedAt),
    id,
  ]);
};

export const getSessionById = async (db: Database, id: SessionId): Promise<Session | null> => {
  const rows = await db.select<SessionRow>(
    'SELECT * FROM sessions WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  const row = rows[0];
  if (!row) {
    return null;
  }
  const workflowRuns = await loadWorkflowsForSession(db, id);
  return toSession(row, [], workflowRuns);
};

const hydrateSessions = async (
  db: Database,
  rows: ReadonlyArray<SessionRow>,
): Promise<ReadonlyArray<Session>> => {
  if (rows.length === 0) {
    return [];
  }
  const sessionIds = rows.map((r) => r.id);
  const placeholders = sessionIds.map(() => '?').join(', ');
  const workflowRows = await db.select<SessionWorkflowRow & { session_id: string }>(
    `SELECT session_id, ${SESSION_WORKFLOW_COLS} FROM session_workflows WHERE session_id IN (${placeholders}) ORDER BY session_id, ordinal ASC`,
    sessionIds,
  );

  const runsBySession = new Map<string, WorkflowRun[]>();
  for (const r of workflowRows) {
    const arr = runsBySession.get(r.session_id) ?? [];
    arr.push(toWorkflowRun(r));
    runsBySession.set(r.session_id, arr);
  }

  return rows.map((row) => toSession(row, [], runsBySession.get(row.id) ?? []));
};

export const listSessionsForWorkspace = async (
  db: Database,
  workspaceId: WorkspaceId,
): Promise<ReadonlyArray<Session>> => {
  const rows = await db.select<SessionRow>(
    'SELECT * FROM sessions WHERE workspace_id = ? AND archived_at IS NULL AND deleted_at IS NULL ORDER BY updated_at DESC',
    [workspaceId],
  );
  return hydrateSessions(db, rows);
};

export const listArchivedSessionsForWorkspace = async (
  db: Database,
  workspaceId: WorkspaceId,
): Promise<ReadonlyArray<Session>> => {
  const rows = await db.select<SessionRow>(
    'SELECT * FROM sessions WHERE workspace_id = ? AND archived_at IS NOT NULL AND deleted_at IS NULL ORDER BY archived_at DESC',
    [workspaceId],
  );
  return hydrateSessions(db, rows);
};

type ListLiveSessionIdsParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
};

export const listLiveSessionIds = async ({
  db,
  workspaceId,
}: ListLiveSessionIdsParams): Promise<ReadonlyArray<SessionId>> => {
  const rows = await db.select<{ id: string }>(
    'SELECT id FROM sessions WHERE workspace_id = ? AND deleted_at IS NULL',
    [workspaceId],
  );
  return rows.map((row) => row.id as SessionId);
};

export type ArchivedSessionRef = {
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
};

type ArchivedSessionRefRow = {
  id: string;
  workspace_id: string;
};

export const listArchivedSessionRefs = async ({
  db,
}: {
  readonly db: Database;
}): Promise<ReadonlyArray<ArchivedSessionRef>> => {
  const rows = await db.select<ArchivedSessionRefRow>(
    'SELECT id, workspace_id FROM sessions WHERE archived_at IS NOT NULL AND deleted_at IS NULL ORDER BY archived_at DESC',
  );
  return rows.map((row) => ({
    sessionId: row.id as SessionId,
    workspaceId: row.workspace_id as WorkspaceId,
  }));
};

export type SessionTitleRef = {
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
  readonly goal: string;
  readonly stateKind: TurnState['kind'];
  readonly updatedAt: IsoDateTime;
};

type SessionTitleRow = {
  id: string;
  workspace_id: string;
  goal: string;
  state_kind: TurnState['kind'];
  updated_at: number;
};

type ListSessionTitlesParams = {
  readonly db: Database;
};

export const listSessionTitlesAcrossWorkspaces = async ({
  db,
}: ListSessionTitlesParams): Promise<ReadonlyArray<SessionTitleRef>> => {
  const rows = await db.select<SessionTitleRow>(
    `SELECT s.id, s.workspace_id, s.goal, s.state_kind, s.updated_at
       FROM sessions s
       JOIN workspaces w ON w.id = s.workspace_id
      WHERE s.archived_at IS NULL AND s.deleted_at IS NULL AND w.deleted_at IS NULL
      ORDER BY s.updated_at DESC
      LIMIT 2000`,
  );
  return rows.map((row) => ({
    sessionId: row.id as SessionId,
    workspaceId: row.workspace_id as WorkspaceId,
    goal: row.goal,
    stateKind: row.state_kind,
    updatedAt: new Date(row.updated_at).toISOString() as IsoDateTime,
  }));
};

export const renameSession = async (
  db: Database,
  id: SessionId,
  goal: string,
  updatedAt: IsoDateTime,
  titleUserEdited = true,
): Promise<boolean> => {
  const { rowsAffected } = await db.execute(
    'UPDATE sessions SET goal = ?, title_user_edited = ?, updated_at = ? WHERE id = ? AND (? = 1 OR title_user_edited = 0)',
    [goal, titleUserEdited ? 1 : 0, Date.parse(updatedAt), id, titleUserEdited ? 1 : 0],
  );
  return rowsAffected > 0;
};

export const deleteSession = async (db: Database, id: SessionId): Promise<void> => {
  await db.transaction({
    statements: [
      { sql: 'UPDATE sessions SET active_mount_id = NULL WHERE id = ?', params: [id] },
      { sql: 'DELETE FROM turn_file_sets WHERE session_id = ?', params: [id] },
      { sql: 'DELETE FROM sessions WHERE id = ?', params: [id] },
    ],
  });
};

export const purgeSessionForDelete = async ({
  db,
  id,
}: {
  readonly db: Database;
  readonly id: SessionId;
}): Promise<void> => {
  const now = Date.now();
  await db.transaction({
    statements: [
      forgetForceAllowedStatement({ sessionId: id }),
      { sql: 'DELETE FROM messages WHERE session_id = ?', params: [id] },
      { sql: 'DELETE FROM turn_events WHERE session_id = ?', params: [id] },
      { sql: 'DELETE FROM limit_continuations WHERE session_id = ?', params: [id] },
      { sql: 'DELETE FROM file_versions WHERE session_id = ?', params: [id] },
      { sql: 'DELETE FROM turn_file_sets WHERE session_id = ?', params: [id] },
      { sql: 'DELETE FROM context_slots WHERE session_id = ?', params: [id] },
      { sql: 'DELETE FROM context_slot_history WHERE session_id = ?', params: [id] },
      { sql: 'DELETE FROM session_decisions WHERE session_id = ?', params: [id] },
      {
        sql: `DELETE FROM goal_attachments
         WHERE session_id = ?
            OR workflow_run_id IN (
              SELECT workflow_run_id FROM session_workflows WHERE session_id = ?
            )`,
        params: [id, id],
      },
      {
        sql: 'UPDATE sessions SET deleted_at = ? WHERE id = ?',
        params: [now, id],
      },
    ],
  });
};

type IsSessionDeletedParams = {
  readonly db: Database;
  readonly id: SessionId;
};

export const isSessionDeleted = async ({ db, id }: IsSessionDeletedParams): Promise<boolean> => {
  const rows = await db.select<{ readonly id: string }>(
    'SELECT id FROM sessions WHERE id = ? AND deleted_at IS NOT NULL',
    [id],
  );
  return rows.length > 0;
};

export const archiveSession = async (db: Database, id: SessionId): Promise<void> => {
  const nowMs = Date.now();
  const offer = offerSessionContinuationsStatement({ sessionId: id, nowMs });
  await db.execute(offer.sql, offer.params);
  const forget = forgetForceAllowedStatement({ sessionId: id });
  await db.execute(forget.sql, forget.params);
  await db.execute('UPDATE sessions SET archived_at = ? WHERE id = ?', [nowMs, id]);
};

export const unarchiveSession = async (db: Database, id: SessionId): Promise<void> => {
  await db.execute('UPDATE sessions SET archived_at = NULL WHERE id = ?', [id]);
};

type MarkSessionOpenedParams = {
  readonly db: Database;
  readonly id: SessionId;
  readonly openedAt: IsoDateTime;
};

export const markSessionOpened = async ({
  db,
  id,
  openedAt,
}: MarkSessionOpenedParams): Promise<void> => {
  await db.execute('UPDATE sessions SET last_opened_at = ? WHERE id = ?', [
    Date.parse(openedAt),
    id,
  ]);
};
