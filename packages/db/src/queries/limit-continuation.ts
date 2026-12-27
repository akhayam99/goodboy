import {
  LIMIT_CONTINUATION_STATES,
  brandId,
  type AgentId,
  type LimitContinuation,
  type LimitContinuationElsewhere,
  type LimitContinuationState,
  type ProviderRunId,
  type SessionId,
  type StoredLimitContinuation,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database, PlainStatement } from '../client';

const STUCK_START_MS = 10 * 60_000;

const IS_AGENT_LIVE = `EXISTS (
  SELECT 1 FROM live_agents a
  JOIN sessions s ON s.id = a.session_id
  WHERE a.id = ? AND s.id = ? AND s.deleted_at IS NULL
)`;

const IS_SUPERSEDED = `(
  (a.provider_run_id IS NOT NULL AND a.provider_run_id <> l.id)
  OR a.done_at IS NOT NULL
  OR a.status IN ('completed', 'skipped')
  OR (a.status = 'stopped' AND a.stopped_by = 'you')
)`;

const FROM_OPEN_SESSIONS = `FROM limit_continuations l
  JOIN live_agents a ON a.id = l.agent_id
  JOIN sessions s ON s.id = l.session_id
  WHERE s.deleted_at IS NULL AND s.archived_at IS NULL`;

type ContinuationRow = {
  readonly id: string;
  readonly agent_id: string;
  readonly session_id: string;
  readonly provider: string;
  readonly reset_at: number;
  readonly state: string;
  readonly payload_json: string;
  readonly automatic_starts: number;
  readonly updated_at: number;
  readonly is_superseded: number;
  readonly is_agent_running: number;
};

type ElsewhereRow = {
  readonly id: string;
  readonly session_id: string;
  readonly agent_name: string;
  readonly workspace_id: string;
  readonly workspace_name: string;
};

type RowParams = {
  readonly row: ContinuationRow;
};

const continuationOf = ({ row }: RowParams): StoredLimitContinuation | null => {
  const state = LIMIT_CONTINUATION_STATES.find((candidate) => candidate === row.state);
  if (state === undefined) {
    return null;
  }
  return {
    id: brandId<ProviderRunId>({ value: row.id }),
    agentId: brandId<AgentId>({ value: row.agent_id }),
    sessionId: brandId<SessionId>({ value: row.session_id }),
    provider: row.provider,
    resetAtMs: row.reset_at,
    state,
    payload: row.payload_json,
    automaticStarts: row.automatic_starts,
    updatedAtMs: row.updated_at,
    isSuperseded: row.is_superseded === 1,
    isAgentRunning: row.is_agent_running === 1,
  };
};

type ReplaceParams = {
  readonly db: Database;
  readonly continuation: LimitContinuation;
};

export const replaceLimitContinuation = async ({
  db,
  continuation,
}: ReplaceParams): Promise<boolean> => {
  const { id, agentId, sessionId, updatedAtMs } = continuation;
  const outcome = await db.transaction({
    statements: [
      { sql: 'DELETE FROM limit_continuations WHERE agent_id = ?', params: [agentId] },
      {
        sql: `INSERT INTO limit_continuations
            (id, agent_id, session_id, provider, reset_at, state, payload_json, automatic_starts,
             created_at, updated_at)
          SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${IS_AGENT_LIVE}`,
        params: [
          id,
          agentId,
          sessionId,
          continuation.provider,
          continuation.resetAtMs,
          continuation.state,
          continuation.payload,
          continuation.automaticStarts,
          updatedAtMs,
          updatedAtMs,
          agentId,
          sessionId,
        ],
      },
    ],
  });
  return outcome.status === 'committed' && (outcome.results[1]?.rowsAffected ?? 0) > 0;
};

type WorkspaceParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
};

export const listLimitContinuations = async ({
  db,
  workspaceId,
}: WorkspaceParams): Promise<ReadonlyArray<StoredLimitContinuation>> => {
  const rows = await db.select<ContinuationRow>(
    `SELECT l.*, ${IS_SUPERSEDED} AS is_superseded, a.status = 'running' AS is_agent_running
     ${FROM_OPEN_SESSIONS} AND s.workspace_id = ?
     ORDER BY l.reset_at, l.created_at, l.id`,
    [workspaceId],
  );
  return rows.flatMap((row) => {
    const continuation = continuationOf({ row });
    return continuation === null ? [] : [continuation];
  });
};

type ElsewhereParams = WorkspaceParams & {
  readonly dueBeforeMs: number;
};

export const listLimitContinuationsElsewhere = async ({
  db,
  workspaceId,
  dueBeforeMs,
}: ElsewhereParams): Promise<ReadonlyArray<LimitContinuationElsewhere>> => {
  const rows = await db.select<ElsewhereRow>(
    `SELECT l.id, l.session_id, a.name AS agent_name, w.id AS workspace_id, w.name AS workspace_name
     FROM limit_continuations l
     JOIN live_agents a ON a.id = l.agent_id
     JOIN sessions s ON s.id = l.session_id
     JOIN workspaces w ON w.id = s.workspace_id
     WHERE s.deleted_at IS NULL AND s.archived_at IS NULL AND w.deleted_at IS NULL
       AND s.workspace_id <> ? AND l.state = 'scheduled' AND l.reset_at <= ?
       AND NOT ${IS_SUPERSEDED}
     ORDER BY l.reset_at, l.id`,
    [workspaceId, dueBeforeMs],
  );
  return rows.map((row) => ({
    id: brandId<ProviderRunId>({ value: row.id }),
    sessionId: brandId<SessionId>({ value: row.session_id }),
    agentName: row.agent_name,
    workspaceId: brandId<WorkspaceId>({ value: row.workspace_id }),
    workspaceName: row.workspace_name,
  }));
};

type MoveParams = {
  readonly db: Database;
  readonly id: ProviderRunId;
  readonly from: LimitContinuationState;
  readonly to: Exclude<LimitContinuationState, 'starting'>;
  readonly nowMs: number;
};

export const moveLimitContinuation = async ({
  db,
  id,
  from,
  to,
  nowMs,
}: MoveParams): Promise<boolean> => {
  const { rowsAffected } = await db.execute(
    `UPDATE limit_continuations
     SET state = ?, automatic_starts = 0, claimed_launch = NULL, updated_at = ?
     WHERE id = ? AND state = ?`,
    [to, nowMs, id, from],
  );
  return rowsAffected > 0;
};

type ClaimParams = {
  readonly db: Database;
  readonly id: ProviderRunId;
  readonly launchId: string | null;
  readonly nowMs: number;
};

export const claimLimitContinuation = async ({
  db,
  id,
  launchId,
  nowMs,
}: ClaimParams): Promise<boolean> => {
  const { rowsAffected } = await db.execute(
    `UPDATE limit_continuations
     SET state = 'starting', claimed_launch = ?, updated_at = ?
     WHERE id = ? AND state = 'scheduled' AND EXISTS (
       SELECT 1 ${FROM_OPEN_SESSIONS}
         AND l.id = limit_continuations.id AND a.status <> 'running' AND NOT ${IS_SUPERSEDED}
     )`,
    [launchId, nowMs, id],
  );
  return rowsAffected > 0;
};

type HandBackParams = {
  readonly db: Database;
  readonly id: ProviderRunId;
};

export const handBackLimitContinuation = async ({ db, id }: HandBackParams): Promise<boolean> => {
  const { rowsAffected } = await db.execute(
    `UPDATE limit_continuations SET state = 'scheduled', claimed_launch = NULL
     WHERE id = ? AND state = 'starting'`,
    [id],
  );
  return rowsAffected > 0;
};

type ReleaseParams = {
  readonly db: Database;
  readonly launchId: string | null;
  readonly nowMs: number;
};

export const releaseStaleLimitContinuations = async ({
  db,
  launchId,
  nowMs,
}: ReleaseParams): Promise<number> => {
  const { rowsAffected } = await db.execute(
    `UPDATE limit_continuations
     SET state = 'offered', automatic_starts = 0, claimed_launch = NULL, updated_at = ?
     WHERE state = 'starting'
       AND ((? IS NOT NULL AND claimed_launch IS NOT ?) OR updated_at < ?)`,
    [nowMs, launchId, launchId, nowMs - STUCK_START_MS],
  );
  return rowsAffected;
};

type DeleteParams = {
  readonly db: Database;
  readonly id: ProviderRunId;
};

export const deleteLimitContinuation = async ({ db, id }: DeleteParams): Promise<void> => {
  await db.execute('DELETE FROM limit_continuations WHERE id = ?', [id]);
};

type DeleteAgentParams = {
  readonly db: Database;
  readonly agentId: AgentId;
};

export const deleteAgentLimitContinuations = async ({
  db,
  agentId,
}: DeleteAgentParams): Promise<void> => {
  await db.execute("DELETE FROM limit_continuations WHERE agent_id = ? AND state <> 'starting'", [
    agentId,
  ]);
};

type SessionStatementParams = {
  readonly sessionId: SessionId;
  readonly nowMs: number;
};

export const offerSessionContinuationsStatement = ({
  sessionId,
  nowMs,
}: SessionStatementParams): PlainStatement => ({
  sql: `UPDATE limit_continuations
    SET state = 'offered', automatic_starts = 0, claimed_launch = NULL, updated_at = ?
    WHERE session_id = ?`,
  params: [nowMs, sessionId],
});
