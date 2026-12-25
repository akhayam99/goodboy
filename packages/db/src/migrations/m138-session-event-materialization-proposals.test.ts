import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { migrate } from './runner';

const NOW = Date.parse('2026-09-04T10:00:00.000Z');

const seedThrough137 = async (): Promise<Database> => {
  const db = await makeMigratedTestDatabase({ throughVersion: 137 });
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at)
     VALUES ('workspace-1', 'Workspace', 'workspace', ?, ?)`,
    [NOW, NOW],
  );
  await db.execute(
    `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
     VALUES ('session-1', 'workspace-1', 'Goal', 'idle', ?, ?)`,
    [NOW, NOW],
  );
  return db;
};

type EventParams = {
  readonly db: Database;
  readonly id: string;
  readonly kind: string;
};

const insertEvent = async ({ db, id, kind }: EventParams): Promise<void> => {
  await db.execute(
    'INSERT INTO session_events (id, session_id, kind, payload_json, created_at) VALUES (?, ?, ?, ?, ?)',
    [
      id,
      'session-1',
      kind,
      '{"projectId":"project-1","projectName":"api","reason":"needs a patch","agentId":"agent-1"}',
      NOW,
    ],
  );
};

describe('m138 session event materialization proposals', () => {
  it('preserves rows written before the rebuild', async () => {
    const db = await seedThrough137();
    await insertEvent({ db, id: 'ev-old', kind: 'project_detached' });

    await migrate(db, migrations);

    const rows = await db.select<{ id: string; kind: string }>(
      'SELECT id, kind FROM session_events',
    );
    expect(rows).toEqual([{ id: 'ev-old', kind: 'project_detached' }]);
  });
});
