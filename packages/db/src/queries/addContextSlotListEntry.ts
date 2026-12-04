import type { SessionId } from '@goodboy/types';
import type { Database } from '../client';

type Params = Readonly<{
  db: Database;
  sessionId: SessionId;
  key: string;
  entry: string;
}>;

type ValueRow = {
  value: string;
};

export const addContextSlotListEntry = async ({
  db,
  sessionId,
  key,
  entry,
}: Params): Promise<string> => {
  await db.execute(
    `INSERT INTO context_slots (session_id, key, value, enabled)
     VALUES (?, ?, ?, 1)
     ON CONFLICT(session_id, key) DO UPDATE SET
       value = CASE
         WHEN instr(',' || context_slots.value || ',', ',' || ? || ',') > 0 THEN context_slots.value
         WHEN context_slots.value = '' THEN ?
         ELSE context_slots.value || ',' || ?
       END,
       enabled = 1`,
    [sessionId, key, entry, entry, entry, entry],
  );
  const rows = await db.select<ValueRow>(
    'SELECT value FROM context_slots WHERE session_id = ? AND key = ?',
    [sessionId, key],
  );
  return rows[0]?.value ?? entry;
};
