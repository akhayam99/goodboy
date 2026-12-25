import { describe, expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrateThrough } from '../test-helpers/migration-rows';

const seed = async () => {
  const db = await makeMigratedTestDatabase({ throughVersion: 211 });
  await db.execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('harborline', 'Harborline', 'harborline', 1, 1)",
  );
  const result = await migrateThrough({ db, version: 212 });
  expect(result.applied).toEqual([212]);
  await db.execute(
    `INSERT INTO chats (id, workspace_id, title, provider, model, last_activity_at, created_at, updated_at)
     VALUES ('chat', 'harborline', 'Ledger rounding on refunds', 'anthropic', 'sonnet', 1, 1, 1)`,
  );
  return db;
};

describe('m212 chats', () => {
  it('refuses a message role or status outside the enum', async () => {
    const db = await seed();
    await expect(
      db.execute(
        `INSERT INTO chat_messages (id, chat_id, role, content, status, created_at, updated_at)
         VALUES ('m1', 'chat', 'system', 'hi', 'done', 1, 1)`,
      ),
    ).rejects.toThrow();
    await expect(
      db.execute(
        `INSERT INTO chat_messages (id, chat_id, role, content, status, created_at, updated_at)
         VALUES ('m2', 'chat', 'user', 'hi', 'idle', 1, 1)`,
      ),
    ).rejects.toThrow();
  });
});
