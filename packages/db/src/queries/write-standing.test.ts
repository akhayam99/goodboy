import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type SessionId, type WorkspaceId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { countContextSlotHistoryForSession, listContextSlotsForSession } from './context-slot';
import { writeContextSlotQuietly } from './write-context-slot-quietly';
import { writeStanding } from './write-standing';

const workspaceId = brandId<WorkspaceId>({ value: 'w1' });
const sessionId = brandId<SessionId>({ value: 's1' });
const EARLY = brandId<IsoDateTime>({ value: '2026-12-26T09:00:00.000Z' });
const LATE = brandId<IsoDateTime>({ value: '2026-12-26T09:05:00.000Z' });

const seed = async () => {
  const db = await makeMigratedTestDatabase();
  const now = Date.now();
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
    [workspaceId, 'ws', '/tmp/ws', now, now],
  );
  await db.execute(
    `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [sessionId, workspaceId, 'goal', 'idle', now, now],
  );
  return db;
};

type Db = Awaited<ReturnType<typeof seed>>;

const storedText = async ({ db }: { readonly db: Db }) =>
  (await listContextSlotsForSession(db, sessionId)).find((slot) => slot.key === 'standing')?.value;

describe('writeStanding', () => {
  it('keeps the sentence of the later pass when an earlier one answers last', async () => {
    const db = await seed();
    await writeStanding({ db, sessionId, key: 'standing', text: 'Late', at: LATE });
    await writeStanding({ db, sessionId, key: 'standing', text: 'Early', at: EARLY });

    expect(await storedText({ db })).toContain('Late');
  });

  it('replaces an older sentence and leaves no history row', async () => {
    const db = await seed();
    await writeStanding({ db, sessionId, key: 'standing', text: 'Early', at: EARLY });
    await writeStanding({ db, sessionId, key: 'standing', text: 'Late', at: LATE });

    expect(await storedText({ db })).toContain('Late');
    expect(await countContextSlotHistoryForSession(db, sessionId)).toEqual({});
  });

  it('writes over a value nobody can read', async () => {
    const db = await seed();
    await writeContextSlotQuietly({ db, sessionId, key: 'standing', value: 'not json' });
    await writeStanding({ db, sessionId, key: 'standing', text: 'Early', at: EARLY });

    expect(await storedText({ db })).toContain('Early');
  });
});
