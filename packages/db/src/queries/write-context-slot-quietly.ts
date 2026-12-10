import type { SessionId } from '@goodboy/types';
import type { Database } from '../client';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly key: string;
  readonly value: string | null;
};

export const writeContextSlotQuietly = async ({
  db,
  sessionId,
  key,
  value,
}: Params): Promise<void> => {
  if (value === null) {
    await db.execute('DELETE FROM context_slots WHERE session_id = ? AND key = ?', [
      sessionId,
      key,
    ]);
    return;
  }
  await db.execute(
    `INSERT INTO context_slots (session_id, key, value, enabled)
     VALUES (?, ?, ?, 1)
     ON CONFLICT(session_id, key) DO UPDATE SET value = excluded.value, enabled = 1`,
    [sessionId, key, value],
  );
};
