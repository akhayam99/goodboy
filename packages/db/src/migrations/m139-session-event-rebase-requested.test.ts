import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { migrate } from './runner';

const NOW = Date.parse('2026-09-04T12:00:00.000Z');

const seedThrough138 = async (): Promise<Database> => {
  const db = await makeMigratedTestDatabase({ throughVersion: 138 });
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
      '{"projectId":"project-1","projectName":"web","branch":"main","behind":126,"agentId":"agent-1"}',
      NOW,
    ],
  );
};

describe('m139 session event rebase requested', () => {
  it('preserves rows written before the rebuild', async () => {
    const db = await seedThrough138();
    await insertEvent({ db, id: 'ev-old', kind: 'project_detached' });

    await migrate(db, migrations);

    const rows = await db.select<{ id: string; kind: string }>(
      'SELECT id, kind FROM session_events',
    );
    expect(rows).toEqual([{ id: 'ev-old', kind: 'project_detached' }]);
  });
});
