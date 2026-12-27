import type { IsoDateTime, SessionId } from '@goodboy/types';
import type { Database } from '../client';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly key: string;
  readonly text: string;
  readonly at: IsoDateTime;
};

export const writeStanding = async ({ db, sessionId, key, text, at }: Params): Promise<void> => {
  await db.execute(
    `INSERT INTO context_slots (session_id, key, value, enabled)
     VALUES (?, ?, ?, 1)
     ON CONFLICT(session_id, key) DO UPDATE SET value = excluded.value, enabled = 1
     WHERE CASE
       WHEN json_valid(context_slots.value)
       THEN coalesce(json_extract(context_slots.value, '$.at'), '') < json_extract(excluded.value, '$.at')
       ELSE 1
     END`,
    [sessionId, key, JSON.stringify({ text, at })],
  );
};
