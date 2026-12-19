import { describe, expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { migrate } from './runner';

type IdentityRow = {
  readonly id: string;
  readonly description: string | null;
  readonly audience: string | null;
};

describe('m265 workspace identity', () => {
  it('leaves every existing workspace without a description or an audience', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 264 });
    await db.execute(
      `INSERT INTO workspaces (id, name, slug, created_at, updated_at)
       VALUES ('harborline', 'Harborline', 'harborline', 1, 1)`,
    );

    await migrate(db, migrations);

    expect(
      await db.select<IdentityRow>('SELECT id, description, audience FROM workspaces'),
    ).toEqual([{ id: 'harborline', description: null, audience: null }]);
  });

  it('stores one of three audiences and refuses any other', async () => {
    const db = await makeMigratedTestDatabase();
    await db.execute(
      `INSERT INTO workspaces (id, name, slug, created_at, updated_at, audience)
       VALUES ('northwind', 'Northwind', 'northwind', 1, 1, 'client')`,
    );

    await expect(
      db.execute(
        `INSERT INTO workspaces (id, name, slug, created_at, updated_at, audience)
         VALUES ('acme', 'Acme', 'acme', 1, 1, 'everyone')`,
      ),
    ).rejects.toThrow();
  });
});
