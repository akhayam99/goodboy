import type {
  ContextSlot,
  ContextSlotAuthor,
  ContextSlotHistoryEntry,
  SessionId,
} from '@goodboy/types';
import type { IsoDateTime } from '@goodboy/types';
import type { Database } from '../client';
import { isoFromMs } from './isoFromMs';

type ContextSlotRow = {
  session_id: string;
  key: string;
  value: string;
  enabled: number;
};

function toContextSlot(row: ContextSlotRow): ContextSlot {
  return {
    key: row.key,
    value: row.value,
    enabled: row.enabled === 1,
  };
}

export const upsertContextSlot = async (
  db: Database,
  sessionId: SessionId,
  slot: ContextSlot,
  author: ContextSlotAuthor = 'summarizer',
): Promise<void> => {
  const existing = await db.select<ContextSlotRow>(
    'SELECT session_id, key, value, enabled FROM context_slots WHERE session_id = ? AND key = ?',
    [sessionId, slot.key],
  );
  const prevValue = existing[0]?.value ?? null;
  if (prevValue !== null && prevValue !== slot.value) {
    await insertContextSlotHistory(db, sessionId, crypto.randomUUID(), slot.key, prevValue, author);
  }
  if (prevValue === null && author === 'user' && slot.value !== '') {
    await insertContextSlotHistory(db, sessionId, crypto.randomUUID(), slot.key, '', author);
  }
  await db.execute(
    `INSERT INTO context_slots (session_id, key, value, enabled)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(session_id, key) DO UPDATE SET
       value = excluded.value,
       enabled = excluded.enabled`,
    [sessionId, slot.key, slot.value, slot.enabled ? 1 : 0],
  );
};

const HISTORY_CAP = 20;

type ContextSlotHistoryRow = {
  id: string;
  key: string;
  value: string;
  author: string;
  created_at: number;
};

function toHistoryDomain(row: ContextSlotHistoryRow): ContextSlotHistoryEntry {
  return {
    id: row.id,
    key: row.key,
    value: row.value,
    author: row.author as ContextSlotAuthor,
    createdAt: new Date(row.created_at).toISOString() as IsoDateTime,
  };
}

export const insertContextSlotHistory = async (
  db: Database,
  sessionId: SessionId,
  id: string,
  key: string,
  value: string,
  author: ContextSlotAuthor,
): Promise<void> => {
  await db.execute(
    `INSERT INTO context_slot_history (id, session_id, key, value, author, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, sessionId, key, value, author, Date.now()],
  );
  await db.execute(
    `DELETE FROM context_slot_history
     WHERE session_id = ? AND key = ? AND id NOT IN (
       SELECT id FROM context_slot_history
       WHERE session_id = ? AND key = ?
       ORDER BY created_at DESC
       LIMIT ${HISTORY_CAP}
     )`,
    [sessionId, key, sessionId, key],
  );
};

export const listContextSlotHistory = async (
  db: Database,
  sessionId: SessionId,
  key: string,
  limit: number = HISTORY_CAP,
): Promise<ReadonlyArray<ContextSlotHistoryEntry>> => {
  const rows = await db.select<ContextSlotHistoryRow>(
    `SELECT id, key, value, author, created_at
     FROM context_slot_history
     WHERE session_id = ? AND key = ?
     ORDER BY created_at DESC
     LIMIT ?`,
    [sessionId, key, limit],
  );
  return rows.map(toHistoryDomain);
};

export const countContextSlotHistoryForSession = async (
  db: Database,
  sessionId: SessionId,
): Promise<Readonly<Record<string, number>>> => {
  const rows = await db.select<{ key: string; total: number }>(
    `SELECT key, COUNT(*) AS total
     FROM context_slot_history
     WHERE session_id = ?
     GROUP BY key`,
    [sessionId],
  );
  return Object.fromEntries(rows.map((row) => [row.key, row.total]));
};

type LastContextUpdateParams = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export const lastContextUpdateAt = async ({
  db,
  sessionId,
}: LastContextUpdateParams): Promise<IsoDateTime | null> => {
  const rows = await db.select<{ at: number | null }>(
    `SELECT COALESCE(
       (SELECT MAX(created_at) FROM context_slot_history
        WHERE session_id = ? AND author = 'summarizer'),
       (SELECT MIN(recorded_at) FROM telemetry_records
        WHERE session_id = ? AND kind = 'summarizer' AND EXISTS (
          SELECT 1 FROM context_slots
          WHERE session_id = ? AND key = 'last_output_summary' AND value <> ''))
     ) AS at`,
    [sessionId, sessionId, sessionId],
  );
  const at = rows[0]?.at ?? null;
  return at === null ? null : isoFromMs({ ms: at });
};

export const listContextSlotsForSession = async (
  db: Database,
  sessionId: SessionId,
): Promise<ReadonlyArray<ContextSlot>> => {
  const rows = await db.select<ContextSlotRow>(
    'SELECT * FROM context_slots WHERE session_id = ? ORDER BY key',
    [sessionId],
  );
  return rows.map(toContextSlot);
};
