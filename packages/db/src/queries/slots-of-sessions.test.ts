import { describe, expect, it } from 'vitest';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { listSlotsOfSessions } from './slots-of-sessions';
import { writeContextSlotQuietly } from './write-context-slot-quietly';

const workspaceId = brandId<WorkspaceId>({ value: 'w1' });
const credit = brandId<SessionId>({ value: 'credit' });
const exporter = brandId<SessionId>({ value: 'exporter' });
const silent = brandId<SessionId>({ value: 'silent' });

const seed = async () => {
  const db = await makeMigratedTestDatabase();
  const now = Date.now();
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
    [workspaceId, 'ws', '/tmp/ws', now, now],
  );
  for (const id of [credit, exporter, silent]) {
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, workspaceId, 'goal', 'idle', now, now],
    );
  }
  await writeContextSlotQuietly({ db, sessionId: credit, key: 'standing', value: 'Fixed' });
  await writeContextSlotQuietly({ db, sessionId: credit, key: 'goal', value: 'Not asked for' });
  await writeContextSlotQuietly({ db, sessionId: exporter, key: 'standing', value: 'Open' });
  return db;
};

describe('listSlotsOfSessions', () => {
  it('reads the asked keys of the asked sessions, with an entry for one that has none', async () => {
    const slots = await listSlotsOfSessions({
      db: await seed(),
      sessionIds: [credit, silent],
      keys: ['standing'],
    });

    expect([...slots]).toEqual([
      [credit, [{ key: 'standing', value: 'Fixed', enabled: true }]],
      [silent, []],
    ]);
  });

  it('finds the slots through the key, without a scan of the table', async () => {
    const db = await seed();
    const plan = await db.select<{ readonly detail: string }>(
      `EXPLAIN QUERY PLAN SELECT session_id, key, value, enabled FROM context_slots
        WHERE session_id IN (?, ?) AND key IN (?) ORDER BY session_id, key`,
      [credit, silent, 'standing'],
    );

    expect(plan.map((row) => row.detail).join(' ')).toMatch(/SEARCH context_slots USING INDEX/);
  });

  it('answers with nothing when no session is asked for', async () => {
    const slots = await listSlotsOfSessions({
      db: await seed(),
      sessionIds: [],
      keys: ['standing'],
    });

    expect(slots.size).toBe(0);
  });
});
