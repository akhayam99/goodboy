import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { insertRow, migrateThrough } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { m255RunRoute } from './m255-run-route';

type ColumnRow = {
  readonly name: string;
};

type ColumnsParams = {
  readonly db: Database;
  readonly table: string;
};

const columnsOf = async ({ db, table }: ColumnsParams): Promise<ReadonlyArray<string>> =>
  (await db.select<ColumnRow>(`SELECT name FROM pragma_table_info('${table}')`)).map(
    (row) => row.name,
  );

const seed = async () => {
  const db = await makeMigratedTestDatabase({ throughVersion: 254 });
  await insertRow({
    db,
    table: 'workspaces',
    row: { id: 'w1', slug: '/tmp/harborline', name: 'Harborline', created_at: 1, updated_at: 1 },
  });
  await insertRow({
    db,
    table: 'chats',
    row: {
      id: 'c1',
      workspace_id: 'w1',
      title: 'Why does notify-relay retry?',
      provider: 'anthropic',
      model: 'm',
      last_activity_at: 5,
      created_at: 1,
      updated_at: 2,
    },
  });
  await insertRow({
    db,
    table: 'chat_messages',
    row: {
      id: 'cm1',
      chat_id: 'c1',
      role: 'assistant',
      content: 'It retries on a 503.',
      status: 'done',
      provider: 'anthropic',
      model: 'sonnet-5',
      created_at: 1,
      updated_at: 2,
    },
  });
  return db;
};

describe('m255 run route', () => {
  it('adds an empty route to spans and chat replies and leaves older rows with none', async () => {
    const db = await seed();

    const result = await migrateThrough({ db, version: 255 });

    expect(result.applied).toEqual([255]);
    expect(await columnsOf({ db, table: 'agent_turn_spans' })).toContain('route');
    expect(await columnsOf({ db, table: 'chat_messages' })).toContain('route');
    expect(await db.select('SELECT id, model, route FROM chat_messages')).toEqual([
      { id: 'cm1', model: 'sonnet-5', route: null },
    ]);
  });

  it('rolls both columns back when the second one already exists', async () => {
    const db = await seed();
    await db.exec('ALTER TABLE chat_messages ADD COLUMN route TEXT');

    await expect(migrateThrough({ db, version: 255 })).rejects.toThrow();

    expect(await columnsOf({ db, table: 'agent_turn_spans' })).not.toContain('route');
    expect(await db.select('SELECT version FROM schema_version WHERE version >= 255')).toEqual([]);
  });

  it('runs as one segment so a crash leaves 254 or 255 and nothing between', () => {
    const migration = migrations.find((candidate) => candidate.version === 255);

    expect(migration?.sql).toBe(m255RunRoute);
    expect(m255RunRoute).not.toMatch(/PRAGMA/i);
  });
});
