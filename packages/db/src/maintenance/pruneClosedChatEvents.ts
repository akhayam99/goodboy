import type { Database } from '../client';
import { pruneInBatches } from './pruneInBatches';
import { DAY_MS } from './retention';

type Params = {
  readonly db: Database;
  readonly now: number;
  readonly maxAgeDays: number;
  readonly maxRows: number;
  readonly keepClosedDays: number;
  readonly batchRows: number;
};

type CountRow = {
  readonly rows: number;
};

const CLOSED_AT = 'COALESCE(sessions.deleted_at, sessions.archived_at)';

export const pruneClosedChatEvents = async ({
  db,
  now,
  maxAgeDays,
  maxRows,
  keepClosedDays,
  batchRows,
}: Params): Promise<number> => {
  const cutoff = now - maxAgeDays * DAY_MS;
  const oldRows = await pruneInBatches({
    db,
    table: 'turn_events',
    selectRowids: `SELECT rowid FROM turn_events
       WHERE session_id IN (SELECT id FROM sessions WHERE ${CLOSED_AT} < ?)
         AND created_at < ?
       LIMIT ?`,
    params: [cutoff, cutoff],
    batchRows,
  });
  const keptSince = now - keepClosedDays * DAY_MS;
  const kept = await db.select<CountRow>(
    `SELECT COUNT(*) AS rows FROM turn_events
       WHERE session_id IN (SELECT id FROM sessions WHERE ${CLOSED_AT} >= ?)`,
    [keptSince],
  );
  const excessRows = await pruneInBatches({
    db,
    table: 'turn_events',
    selectRowids: `SELECT turn_events.rowid FROM turn_events
       JOIN sessions ON sessions.id = turn_events.session_id
       WHERE ${CLOSED_AT} < ?
       ORDER BY ${CLOSED_AT} DESC, turn_events.created_at DESC, turn_events.rowid DESC
       LIMIT ? OFFSET ?`,
    params: [keptSince],
    batchRows,
    offsetRows: Math.max(0, maxRows - (kept[0]?.rows ?? 0)),
  });
  return oldRows + excessRows;
};
