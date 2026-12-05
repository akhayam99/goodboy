import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { foreignKeyViolations, insertRow, migrateThrough } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { m253ChatsAnyProvider } from './m253-chats-any-provider';

type DatabaseParams = {
  readonly db: Database;
};

type ChatRowParams = {
  readonly id: string;
  readonly provider: string;
};

const chatRow = ({ id, provider }: ChatRowParams) => ({
  id,
  workspace_id: 'w1',
  title: 'Where is the retry policy?',
  provider,
  model: 'm',
  last_activity_at: 5,
  created_at: 1,
  updated_at: 2,
});

const seedChats = async ({ db }: DatabaseParams): Promise<void> => {
  await insertRow({
    db,
    table: 'workspaces',
    row: { id: 'w1', slug: '/tmp/harborline', name: 'Harborline', created_at: 1, updated_at: 1 },
  });
  await insertRow({ db, table: 'chats', row: chatRow({ id: 'c1', provider: 'anthropic' }) });
  await insertRow({ db, table: 'chats', row: chatRow({ id: 'c2', provider: 'codex' }) });
  await insertRow({
    db,
    table: 'chat_messages',
    row: {
      id: 'cm1',
      chat_id: 'c1',
      role: 'user',
      content: 'Why does notify-relay retry?',
      status: 'done',
      created_at: 1,
      updated_at: 1,
    },
  });
};

const indexNames = async ({ db }: DatabaseParams): Promise<ReadonlyArray<string>> =>
  (
    await db.select<{ readonly name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'chats' AND sql IS NOT NULL ORDER BY name",
    )
  ).map((row) => row.name);

describe('m253 chats on any provider', () => {
  it('keeps every chat, its messages and its indexes on a copy saved at 252', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 252 });
    await seedChats({ db });

    const result = await migrateThrough({ db, version: 253 });

    expect(result.applied).toEqual([253]);
    expect(
      await db.select('SELECT id, provider, title, last_activity_at FROM chats ORDER BY id'),
    ).toEqual([
      { id: 'c1', provider: 'anthropic', title: 'Where is the retry policy?', last_activity_at: 5 },
      { id: 'c2', provider: 'codex', title: 'Where is the retry policy?', last_activity_at: 5 },
    ]);
    expect(await db.select('SELECT id, chat_id FROM chat_messages')).toEqual([
      { id: 'cm1', chat_id: 'c1' },
    ]);
    expect(await indexNames({ db })).toEqual([
      'idx_chats_session_activity',
      'idx_chats_workspace_activity',
    ]);
    expect(await foreignKeyViolations(db)).toEqual([]);
  });

  it('refuses a provider id before 253 and stores any provider id after it', async () => {
    const before = await makeMigratedTestDatabase({ throughVersion: 252 });
    await seedChats({ db: before });
    await expect(
      insertRow({ db: before, table: 'chats', row: chatRow({ id: 'c3', provider: 'acp' }) }),
    ).rejects.toThrow();

    const db = await makeMigratedTestDatabase();
    await seedChats({ db });
    await insertRow({ db, table: 'chats', row: chatRow({ id: 'c3', provider: 'acp' }) });
    await insertRow({ db, table: 'chats', row: chatRow({ id: 'c4', provider: 'ledger-core' }) });

    expect(await db.select('SELECT provider FROM chats ORDER BY id')).toEqual([
      { provider: 'anthropic' },
      { provider: 'codex' },
      { provider: 'acp' },
      { provider: 'ledger-core' },
    ]);
  });

  it('still drops the messages of a deleted chat', async () => {
    const db = await makeMigratedTestDatabase();
    await seedChats({ db });

    await db.execute("DELETE FROM chats WHERE id = 'c1'");

    expect(await db.select('SELECT id FROM chat_messages')).toEqual([]);
  });

  it('starts again from a half run that left its copy behind', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 252 });
    await seedChats({ db });
    await db.exec('CREATE TABLE chats_new (id TEXT PRIMARY KEY)');

    const result = await migrateThrough({ db, version: 253 });

    expect(result.applied).toEqual([253]);
    expect(await db.select('SELECT COUNT(*) AS total FROM chats')).toEqual([{ total: 2 }]);
    expect(await db.select("SELECT name FROM sqlite_master WHERE name = 'chats_new'")).toEqual([]);
  });

  it('rolls the rebuild back when an index it recreates is blocked', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 252 });
    await seedChats({ db });
    await db.exec('DROP INDEX idx_chats_session_activity');
    await db.exec('CREATE VIEW idx_chats_session_activity AS SELECT id FROM chats');

    await expect(migrateThrough({ db, version: 253 })).rejects.toThrow();

    expect(await db.select('SELECT COUNT(*) AS total FROM chats')).toEqual([{ total: 2 }]);
    expect(await db.select('SELECT version FROM schema_version WHERE version >= 253')).toEqual([]);
    expect(await db.select("SELECT name FROM sqlite_master WHERE name = 'chats_new'")).toEqual([]);
  });

  it('runs as one segment so a crash leaves 252 or 253 and nothing between', () => {
    const migration = migrations.find((candidate) => candidate.version === 253);

    expect(migration?.sql).toBe(m253ChatsAnyProvider);
    expect(m253ChatsAnyProvider.match(/PRAGMA\s+foreign_keys\s*=\s*OFF/gi)).toHaveLength(1);
    expect(m253ChatsAnyProvider.match(/PRAGMA\s+foreign_keys\s*=\s*ON/gi)).toHaveLength(1);
  });
});
