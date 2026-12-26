import type { AgentId } from '@goodboy/types';
import type { Database } from '../client';

type Params = {
  readonly db: Database;
  readonly agentId: AgentId;
  readonly now: number;
};

type FirstRow = {
  readonly first_message_at: number | null;
  readonly first_event_at: number | null;
};

const UNWRITTEN_EVENT_MS = 60_000;

export const hasTrimmedTranscript = async ({ db, agentId, now }: Params): Promise<boolean> => {
  const rows = await db.select<FirstRow>(
    `SELECT (SELECT MIN(created_at) FROM messages WHERE agent_id = ?) AS first_message_at,
            (SELECT MIN(created_at) FROM turn_events WHERE agent_id = ?) AS first_event_at`,
    [agentId, agentId],
  );
  const firstMessageAt = rows[0]?.first_message_at ?? null;
  if (firstMessageAt === null) {
    return false;
  }
  return (rows[0]?.first_event_at ?? now) - firstMessageAt > UNWRITTEN_EVENT_MS;
};
