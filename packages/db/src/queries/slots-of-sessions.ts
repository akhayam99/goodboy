import { brandId, type ContextSlot, type SessionId } from '@goodboy/types';
import type { Database } from '../client';

type Params = {
  readonly db: Database;
  readonly sessionIds: ReadonlyArray<SessionId>;
  readonly keys: ReadonlyArray<string>;
};

type SlotRow = {
  readonly session_id: string;
  readonly key: string;
  readonly value: string;
  readonly enabled: number;
};

type PlaceholdersParams = {
  readonly items: ReadonlyArray<string>;
};

const placeholdersOf = ({ items }: PlaceholdersParams): string => items.map(() => '?').join(', ');

export const listSlotsOfSessions = async ({
  db,
  sessionIds,
  keys,
}: Params): Promise<ReadonlyMap<SessionId, ReadonlyArray<ContextSlot>>> => {
  const slots = new Map<SessionId, Array<ContextSlot>>(sessionIds.map((id) => [id, []]));
  if (sessionIds.length === 0 || keys.length === 0) {
    return slots;
  }
  const rows = await db.select<SlotRow>(
    `SELECT session_id, key, value, enabled FROM context_slots
      WHERE session_id IN (${placeholdersOf({ items: sessionIds })})
        AND key IN (${placeholdersOf({ items: keys })})
      ORDER BY session_id, key`,
    [...sessionIds, ...keys],
  );
  for (const row of rows) {
    slots
      .get(brandId<SessionId>({ value: row.session_id }))
      ?.push({ key: row.key, value: row.value, enabled: row.enabled === 1 });
  }
  return slots;
};
