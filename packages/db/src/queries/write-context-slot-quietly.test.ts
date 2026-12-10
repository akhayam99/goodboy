import { describe, expect, it } from 'vitest';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { countContextSlotHistoryForSession, listContextSlotsForSession } from './context-slot';
import { writeContextSlotQuietly } from './write-context-slot-quietly';

const workspaceId = brandId<WorkspaceId>({ value: 'w1' });
const sessionId = brandId<SessionId>({ value: 's1' });
const otherSessionId = brandId<SessionId>({ value: 's2' });

const seed = async () => {
  const db = await makeMigratedTestDatabase();
  const now = Date.now();
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
    [workspaceId, 'ws', '/tmp/ws', now, now],
  );
  for (const id of [sessionId, otherSessionId]) {
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, workspaceId, 'goal', 'idle', now, now],
    );
  }
  return db;
};

describe('writeContextSlotQuietly', () => {
  it('writes and replaces a slot for one session with no history row', async () => {
    const db = await seed();
    await writeContextSlotQuietly({ db, sessionId, key: 'figma_frame', value: 'one' });
    await writeContextSlotQuietly({ db, sessionId, key: 'figma_frame', value: 'two' });
    const slots = await listContextSlotsForSession(db, sessionId);
    expect(slots.filter((slot) => slot.key === 'figma_frame')).toEqual([
      { key: 'figma_frame', value: 'two', enabled: true },
    ]);
    expect(await countContextSlotHistoryForSession(db, sessionId)).toEqual({});
  });

  it('removes the slot of the named session only', async () => {
    const db = await seed();
    await writeContextSlotQuietly({ db, sessionId, key: 'figma_frame', value: 'one' });
    await writeContextSlotQuietly({
      db,
      sessionId: otherSessionId,
      key: 'figma_frame',
      value: 'two',
    });
    await writeContextSlotQuietly({ db, sessionId, key: 'figma_frame', value: null });
    expect(await listContextSlotsForSession(db, sessionId)).toEqual([]);
    expect(await listContextSlotsForSession(db, otherSessionId)).toHaveLength(1);
  });
});
