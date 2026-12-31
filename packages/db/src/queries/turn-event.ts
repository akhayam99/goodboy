import {
  TURN_EVENT_CUT_MARK,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
} from '@goodboy/types';
import type { Database } from '../client';
import { isJsonRecord, parseJsonColumn } from '../shared/parseJsonColumn';

type TurnEventRow = {
  id: string;
  session_id: string;
  agent_id: string;
  payload: string;
  created_at: number;
};

type AgentRunIdRow = {
  readonly agent_id: AgentId;
  readonly run_id: ProviderRunId;
};

type CountUserTextEventsParams = {
  readonly db: Database;
  readonly agentId: AgentId;
  readonly deliveryId?: string;
};

type CountRow = {
  count: number;
};

const MAX_PAYLOAD_BYTES = 64 * 1024;
const MAX_TRUNCATED_STRING_LENGTH = 4096;

type SerializeTurnEventParams = {
  readonly event: TurnEvent;
};

const payloadBytes = (payload: string): number => new TextEncoder().encode(payload).byteLength;

const markTruncated = (value: string): string =>
  `${value.slice(0, MAX_TRUNCATED_STRING_LENGTH)}${TURN_EVENT_CUT_MARK}`;

const toTruncatedEvent = ({ event }: SerializeTurnEventParams): TurnEvent => {
  switch (event.kind) {
    case 'user_text':
      return {
        kind: event.kind,
        runId: event.runId,
        text: markTruncated(event.text),
        ...(event.attachments !== undefined ? { attachments: [] } : {}),
        ...(event.provider !== undefined ? { provider: event.provider } : {}),
        ...(event.model !== undefined ? { model: markTruncated(event.model) } : {}),
        ...(event.handoffId !== undefined ? { handoffId: event.handoffId } : {}),
        ...(event.sentVia !== undefined ? { sentVia: event.sentVia } : {}),
        ...(event.deliveryId !== undefined ? { deliveryId: event.deliveryId } : {}),
        ...(event.deliveredBy !== undefined ? { deliveredBy: event.deliveredBy } : {}),
        ...(event.outboxIds !== undefined ? { outboxIds: event.outboxIds } : {}),
        at: event.at,
      };
    case 'operator_text':
      return { ...event, text: markTruncated(event.text) };
    case 'assistant_text':
      return { ...event, delta: markTruncated(event.delta) };
    case 'tool_call_start':
      return {
        kind: event.kind,
        runId: event.runId,
        toolUseId: markTruncated(event.toolUseId),
        toolName: markTruncated(event.toolName),
        input: TURN_EVENT_CUT_MARK,
        at: event.at,
      };
    case 'tool_call_end':
      return {
        kind: event.kind,
        runId: event.runId,
        toolUseId: markTruncated(event.toolUseId),
        output: TURN_EVENT_CUT_MARK,
        isError: event.isError,
        at: event.at,
      };
    case 'file_edit':
      return { ...event, path: markTruncated(event.path) };
    case 'usage':
      return {
        kind: event.kind,
        runId: event.runId,
        usage: event.usage,
        at: event.at,
      };
    case 'error':
    case 'decision_note':
    case 'artifact_capture_failed':
      return { ...event, message: markTruncated(event.message) };
    case 'done':
      return event;
    case 'lead_edit':
      return {
        ...event,
        summary: markTruncated(event.summary),
        files: event.files
          .slice(0, 16)
          .map((file) => ({ ...file, path: markTruncated(file.path) })),
      };
    case 'processes_stopped':
      return {
        ...event,
        stopped: event.stopped
          .slice(0, 16)
          .map((process) => ({ ...process, name: markTruncated(process.name) })),
      };
    case 'browser_step':
      return {
        ...event,
        label: event.label === null ? null : markTruncated(event.label),
        option: event.option === null ? null : markTruncated(event.option),
        files: event.files.slice(0, 16).map(markTruncated),
      };
    case 'provider_session_init':
      return { ...event, providerSessionId: markTruncated(event.providerSessionId) };
    case 'skill_invocation':
      return {
        ...event,
        skillName: markTruncated(event.skillName),
        args: event.args.slice(0, 8).map(markTruncated),
      };
    case 'step_transition':
      return {
        ...event,
        fromStep: { ...event.fromStep, name: markTruncated(event.fromStep.name) },
        toStep: { ...event.toStep, name: markTruncated(event.toStep.name) },
        carryForwardContext: markTruncated(event.carryForwardContext),
      };
    case 'orchestrator_decision':
      return {
        ...event,
        reason: markTruncated(event.reason),
        ...(event.stepName !== undefined ? { stepName: markTruncated(event.stepName) } : {}),
        ...(event.operatorNote !== undefined
          ? { operatorNote: markTruncated(event.operatorNote) }
          : {}),
      };
    case 'permission_request':
      return {
        kind: event.kind,
        runId: event.runId,
        toolUseId: markTruncated(event.toolUseId),
        toolName: markTruncated(event.toolName),
        input: TURN_EVENT_CUT_MARK,
        at: event.at,
      };
    case 'permission_decision':
      return event;
    case 'unknown_payload':
      return { ...event, raw: TURN_EVENT_CUT_MARK };
    default: {
      const exhaustive: never = event;
      return exhaustive;
    }
  }
};

const serializeTurnEvent = ({ event }: SerializeTurnEventParams): string | null => {
  if (event.kind === 'unknown_payload') {
    return null;
  }
  const payload = JSON.stringify(event);
  if (payloadBytes(payload) <= MAX_PAYLOAD_BYTES) {
    return payload;
  }
  const truncatedPayload = JSON.stringify(toTruncatedEvent({ event }));
  if (payloadBytes(truncatedPayload) <= MAX_PAYLOAD_BYTES) {
    return truncatedPayload;
  }
  if (event.kind === 'browser_step') {
    return null;
  }
  return JSON.stringify({
    kind: 'error',
    runId: event.runId,
    message: `${event.kind}${TURN_EVENT_CUT_MARK}`,
    retryable: false,
    at: event.at,
  } satisfies TurnEvent);
};

export const isStoredTurnEvent = (value: unknown): value is TurnEvent =>
  isJsonRecord(value) && typeof value.kind === 'string';

function rowToEvent(row: TurnEventRow): TurnEvent | null {
  return parseJsonColumn<TurnEvent | null>({
    value: row.payload,
    isValid: isStoredTurnEvent,
    fallback: null,
  });
}

type TranscriptRowParams = {
  readonly row: TurnEventRow;
};

const transcriptEventOf = ({ row }: TranscriptRowParams): TurnEvent | null => {
  const event = rowToEvent(row);
  return event?.kind === 'browser_step' ? null : event;
};

function eventTimestamp(event: TurnEvent): number {
  if ('at' in event && typeof event.at === 'string') {
    const parsed = Date.parse(event.at);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }
  return Date.now();
}

export const insertTurnEvent = async (
  db: Database,
  args: {
    readonly id: string;
    readonly sessionId: SessionId;
    readonly agentId: AgentId;
    readonly event: TurnEvent;
  },
): Promise<void> => {
  const payload = serializeTurnEvent({ event: args.event });
  if (payload === null) {
    return;
  }
  await db.execute(
    `INSERT INTO turn_events (id, session_id, agent_id, payload, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO NOTHING`,
    [args.id, args.sessionId, args.agentId, payload, eventTimestamp(args.event)],
  );
};

export type PendingTurnEventInsert = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly event: TurnEvent;
};

export const insertTurnEventsBatch = async (
  db: Database,
  inserts: ReadonlyArray<PendingTurnEventInsert>,
): Promise<void> => {
  if (inserts.length === 0) {
    return;
  }
  if (inserts.length === 1) {
    const ins = inserts[0]!;
    await insertTurnEvent(db, ins);
    return;
  }
  const persisted = inserts.flatMap((insert) => {
    const payload = serializeTurnEvent({ event: insert.event });
    return payload === null ? [] : [{ insert, payload }];
  });
  if (persisted.length === 0) {
    return;
  }
  const placeholders = persisted.map(() => '(?, ?, ?, ?, ?)').join(', ');
  const values: unknown[] = [];
  for (const { insert, payload } of persisted) {
    values.push(insert.id, insert.sessionId, insert.agentId, payload, eventTimestamp(insert.event));
  }
  await db.execute(
    `INSERT INTO turn_events (id, session_id, agent_id, payload, created_at) VALUES ${placeholders}
     ON CONFLICT(id) DO NOTHING`,
    values,
  );
};

type InsertLiveParams = {
  readonly db: Database;
  readonly inserts: ReadonlyArray<PendingTurnEventInsert>;
};

export const insertLiveTurnEvents = async ({ db, inserts }: InsertLiveParams): Promise<void> => {
  const rows = inserts.flatMap(({ id, sessionId, agentId, event }) => {
    const payload = serializeTurnEvent({ event });
    return payload === null ? [] : [[id, sessionId, agentId, payload, eventTimestamp(event)]];
  });
  if (rows.length === 0) {
    return;
  }
  await db.execute(
    `INSERT INTO turn_events (id, session_id, agent_id, payload, created_at)
     SELECT incoming.column1, incoming.column2, incoming.column3, incoming.column4, incoming.column5
       FROM (VALUES ${rows.map(() => '(?, ?, ?, ?, ?)').join(', ')}) AS incoming
      WHERE EXISTS (
        SELECT 1 FROM live_agents
          JOIN sessions ON sessions.id = live_agents.session_id
         WHERE live_agents.id = incoming.column3 AND sessions.deleted_at IS NULL
      )
     ON CONFLICT(id) DO NOTHING`,
    rows.flat(),
  );
};

type ListLatestParams = {
  readonly db: Database;
  readonly agentId: AgentId;
  readonly limit: number;
};

type LatestTurnEvents = {
  readonly events: ReadonlyArray<TurnEvent>;
  readonly isWhole: boolean;
};

export const listLatestTurnEventsForAgent = async ({
  db,
  agentId,
  limit,
}: ListLatestParams): Promise<LatestTurnEvents> => {
  const rows = await db.select<TurnEventRow>(
    'SELECT * FROM turn_events WHERE agent_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?',
    [agentId, limit],
  );
  const events = rows
    .map((row) => transcriptEventOf({ row }))
    .filter((e): e is TurnEvent => e !== null);
  events.reverse();
  return { events, isWhole: rows.length < limit };
};

export type StoredTurnEvent = {
  readonly id: string;
  readonly event: TurnEvent;
};

type ListEntriesParams = {
  readonly db: Database;
  readonly agentId: AgentId;
};

export const listTurnEventEntriesForAgent = async ({
  db,
  agentId,
}: ListEntriesParams): Promise<ReadonlyArray<StoredTurnEvent>> => {
  const rows = await db.select<TurnEventRow>(
    'SELECT * FROM turn_events WHERE agent_id = ? ORDER BY created_at ASC, rowid ASC',
    [agentId],
  );
  return rows.flatMap((row) => {
    const event = transcriptEventOf({ row });
    return event === null ? [] : [{ id: row.id, event }];
  });
};

export const listTurnEventsForSession = async (
  db: Database,
  sessionId: SessionId,
): Promise<ReadonlyArray<TurnEvent>> => {
  const rows = await db.select<TurnEventRow>(
    'SELECT * FROM turn_events WHERE session_id = ? ORDER BY created_at ASC, rowid ASC',
    [sessionId],
  );
  return rows.map((row) => transcriptEventOf({ row })).filter((e): e is TurnEvent => e !== null);
};

export const countUserTextEvents = async ({
  db,
  agentId,
  deliveryId,
}: CountUserTextEventsParams): Promise<number> => {
  const rows = await db.select<CountRow>(
    `SELECT COUNT(*) AS count
     FROM turn_events
     WHERE agent_id = ? AND json_extract(payload, '$.kind') = 'user_text'
       AND (? IS NULL OR json_extract(payload, '$.deliveryId') = ?)`,
    [agentId, deliveryId ?? null, deliveryId ?? null],
  );
  return rows[0]?.count ?? 0;
};

type TextRow = {
  text: string | null;
};

export const readFirstUserText = async ({
  db,
  agentId,
}: CountUserTextEventsParams): Promise<string | null> => {
  const rows = await db.select<TextRow>(
    `SELECT json_extract(payload, '$.text') AS text
     FROM turn_events
     WHERE agent_id = ?
       AND (
         json_extract(payload, '$.kind') = 'operator_text'
         OR (
           json_extract(payload, '$.kind') = 'user_text'
           AND json_extract(payload, '$.deliveredBy') IS NULL
         )
       )
     ORDER BY json_extract(payload, '$.kind') = 'operator_text' DESC, created_at ASC, rowid ASC
     LIMIT 1`,
    [agentId],
  );
  const text = rows[0]?.text;
  return typeof text === 'string' ? text : null;
};

type PermissionAskParams = {
  readonly db: Database;
  readonly agentId: AgentId;
  readonly runId: ProviderRunId;
};

export type UndecidedPermissionAsk = {
  readonly runId: ProviderRunId;
  readonly toolUseId: string;
  readonly at: IsoDateTime;
};

export const findUndecidedPermissionAsk = async ({
  db,
  agentId,
  runId,
}: PermissionAskParams): Promise<UndecidedPermissionAsk | null> => {
  const rows = await db.select<TurnEventRow>(
    `SELECT * FROM turn_events
     WHERE agent_id = ?
       AND json_extract(payload, '$.runId') = ?
       AND json_extract(payload, '$.kind') IN ('permission_request', 'permission_decision')
     ORDER BY created_at ASC, rowid ASC`,
    [agentId, runId],
  );
  const decided = new Set<string>();
  const asks: Array<UndecidedPermissionAsk> = [];
  for (const row of rows) {
    const event = rowToEvent(row);
    if (event?.kind === 'permission_decision') {
      decided.add(event.toolUseId);
      continue;
    }
    if (event?.kind === 'permission_request') {
      asks.push({ runId: event.runId, toolUseId: event.toolUseId, at: event.at });
    }
  }
  return asks.filter((ask) => !decided.has(ask.toolUseId)).at(-1) ?? null;
};

export const listPermissionEventsOfRun = async ({
  db,
  agentId,
  runId,
}: PermissionAskParams): Promise<ReadonlyArray<TurnEvent>> => {
  const rows = await db.select<TurnEventRow>(
    `SELECT * FROM turn_events
     WHERE agent_id = ?
       AND json_extract(payload, '$.runId') = ?
       AND json_extract(payload, '$.kind') IN
         ('permission_request', 'permission_decision', 'tool_call_end')
     ORDER BY created_at ASC, rowid ASC`,
    [agentId, runId],
  );
  return rows.flatMap((row) => {
    const event = rowToEvent(row);
    return event === null ? [] : [event];
  });
};

type SessionScopedTurnEventParams = {
  readonly db: Database;
  readonly sessionIds: ReadonlyArray<SessionId>;
};

export type TurnEventStorageStats = {
  readonly rowCount: number;
  readonly payloadBytes: number;
};

type StatsRow = {
  row_count: number;
  payload_bytes: number | null;
};

export const getTurnEventStatsForSessions = async ({
  db,
  sessionIds,
}: SessionScopedTurnEventParams): Promise<TurnEventStorageStats> => {
  if (sessionIds.length === 0) {
    return { rowCount: 0, payloadBytes: 0 };
  }
  const placeholders = sessionIds.map(() => '?').join(', ');
  const rows = await db.select<StatsRow>(
    `SELECT COUNT(*) AS row_count, SUM(LENGTH(payload)) AS payload_bytes
     FROM turn_events
     WHERE session_id IN (${placeholders})`,
    sessionIds,
  );
  const row = rows[0];
  return {
    rowCount: row?.row_count ?? 0,
    payloadBytes: row?.payload_bytes ?? 0,
  };
};

export const deleteTurnEventsForSessions = async ({
  db,
  sessionIds,
}: SessionScopedTurnEventParams): Promise<number> => {
  if (sessionIds.length === 0) {
    return 0;
  }
  const placeholders = sessionIds.map(() => '?').join(', ');
  const result = await db.execute(
    `DELETE FROM turn_events WHERE session_id IN (${placeholders})`,
    sessionIds,
  );
  return result.rowsAffected;
};

export const listAgentRunIdsForSession = async (
  db: Database,
  sessionId: SessionId,
): Promise<Map<AgentId, ReadonlyArray<ProviderRunId>>> => {
  const rows = await db.select<AgentRunIdRow>(
    `SELECT agent_id, run_id
       FROM (
         SELECT agent_id,
                json_extract(payload, '$.runId') AS run_id,
                created_at,
                rowid AS event_rowid,
                ROW_NUMBER() OVER (
                  PARTITION BY agent_id, json_extract(payload, '$.runId')
                  ORDER BY created_at ASC, rowid ASC
                ) AS seen
           FROM turn_events
          WHERE session_id = ?
            AND json_valid(payload)
            AND json_type(payload, '$.runId') = 'text'
       )
      WHERE seen = 1 AND run_id <> '' AND run_id <> 'history'
      ORDER BY created_at ASC, event_rowid ASC`,
    [sessionId],
  );
  const result = new Map<AgentId, ProviderRunId[]>();
  for (const row of rows) {
    const bucket = result.get(row.agent_id) ?? [];
    bucket.push(row.run_id);
    result.set(row.agent_id, bucket);
  }
  return result;
};
