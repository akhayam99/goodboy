import { describe, expect, it } from 'vitest';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { addContextSlotListEntry } from './addContextSlotListEntry';

const WORKSPACE = brandId<WorkspaceId>({ value: 'w1' });
const SESSION = brandId<SessionId>({ value: 's1' });
const KEY = 'lead_locked_headings';

const seed = async () => {
  const db = await makeMigratedTestDatabase();
  const now = Date.now();
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
    [WORKSPACE, 'ws', '/tmp/ws', now, now],
  );
  await db.execute(
    `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [SESSION, WORKSPACE, 'goal', 'idle', now, now],
  );
  return db;
};

describe('addContextSlotListEntry', () => {
  it('keeps both entries when two saves land at once', async () => {
    const db = await seed();

    await Promise.all([
      addContextSlotListEntry({ db, sessionId: SESSION, key: KEY, entry: 'Constraints' }),
      addContextSlotListEntry({ db, sessionId: SESSION, key: KEY, entry: 'Failed' }),
    ]);

    const rows = await db.select<{ value: string }>(
      'SELECT value FROM context_slots WHERE session_id = ? AND key = ?',
      [SESSION, KEY],
    );
    expect(rows[0]?.value.split(',').sort()).toEqual(['Constraints', 'Failed']);
  });

  it('adds an entry once and returns the merged list', async () => {
    const db = await seed();

    await addContextSlotListEntry({ db, sessionId: SESSION, key: KEY, entry: 'Constraints' });
    const merged = await addContextSlotListEntry({
      db,
      sessionId: SESSION,
      key: KEY,
      entry: 'Constraints',
    });

    expect(merged).toBe('Constraints');
    expect(
      await addContextSlotListEntry({ db, sessionId: SESSION, key: KEY, entry: 'Failed' }),
    ).toBe('Constraints,Failed');
  });
});
