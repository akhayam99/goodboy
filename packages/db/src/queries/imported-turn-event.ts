import type { AgentId, SessionId, TurnEvent, WorkspaceId } from '@goodboy/types';
import { IMPORT_ID_PREFIX, type SessionImportTool } from '@goodboy/types/session-import';
import type { Database, Statement } from '../client';
import { serializeTurnEvent } from './turn-event';

const ROWS_PER_STATEMENT = 200;

type SourceParams = {
  readonly tool: SessionImportTool;
  readonly sourceSessionId: string;
};

const sourceKeyOf = ({ tool, sourceSessionId }: SourceParams): string =>
  `${IMPORT_ID_PREFIX}${tool}:${sourceSessionId}`;

type InsertParams = SourceParams & {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly events: ReadonlyArray<TurnEvent>;
  readonly importedAtMs: number;
};

export const insertImportedTurnEvents = async ({
  db,
  tool,
  sourceSessionId,
  sessionId,
  agentId,
  events,
  importedAtMs,
}: InsertParams): Promise<void> => {
  const prefix = `${sourceKeyOf({ tool, sourceSessionId })}:${agentId}`;
  const rows = events.flatMap((event, index) => {
    const payload = serializeTurnEvent({ event });
    return payload === null
      ? []
      : [[`${prefix}:${index}`, sessionId, agentId, payload, importedAtMs]];
  });
  const statements: Statement[] = [];
  for (let start = 0; start < rows.length; start += ROWS_PER_STATEMENT) {
    const batch = rows.slice(start, start + ROWS_PER_STATEMENT);
    statements.push({
      sql: `INSERT INTO turn_events (id, session_id, agent_id, payload, created_at)
            VALUES ${batch.map(() => '(?, ?, ?, ?, ?)').join(', ')}`,
      params: batch.flat(),
    });
  }
  if (statements.length === 0) {
    return;
  }
  await db.transaction({ statements });
};

type FindParams = SourceParams & {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
};

type SessionRow = {
  readonly session_id: SessionId;
};

export const findImportedSession = async ({
  db,
  workspaceId,
  tool,
  sourceSessionId,
}: FindParams): Promise<SessionId | null> => {
  const key = sourceKeyOf({ tool, sourceSessionId });
  const rows = await db.select<SessionRow>(
    `SELECT e.session_id
       FROM turn_events e
       JOIN sessions s ON s.id = e.session_id
      WHERE e.id >= ? AND e.id < ?
        AND s.workspace_id = ? AND s.deleted_at IS NULL AND s.archived_at IS NULL
      ORDER BY e.created_at DESC
      LIMIT 1`,
    [`${key}:`, `${key};`, workspaceId],
  );
  return rows[0]?.session_id ?? null;
};
