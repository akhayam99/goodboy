import { describe, expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { insertRow, migrateThrough } from '../test-helpers/migration-rows';

type Database = Awaited<ReturnType<typeof makeMigratedTestDatabase>>;

type SeedParams = {
  readonly db: Database;
};

type RowParams = {
  readonly overrides: Readonly<Record<string, unknown>>;
};

const seedOwners = async ({ db }: SeedParams): Promise<void> => {
  await insertRow({
    db,
    table: 'workspaces',
    row: { id: 'w1', slug: '/tmp/harborline', name: 'Harborline', created_at: 1, updated_at: 1 },
  });
  await db.execute(
    "INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at) VALUES ('p1', 'w1', 'payments-api', '/repo/payments-api', 'folder', 1, 1)",
  );
  await insertRow({
    db,
    table: 'sessions',
    row: {
      id: 's1',
      workspace_id: 'w1',
      goal: 'Northwind',
      state_kind: 'idle',
      created_at: 1,
      updated_at: 1,
    },
  });
};

const tabRow = ({ overrides }: RowParams) => ({
  id: 't1',
  session_id: 's1',
  project_id: null,
  url: 'https://staging.harborline.example/',
  title: 'Staging',
  position: 0,
  created_at: 1,
  updated_at: 1,
  ...overrides,
});

describe('m258 browser workspace tabs', () => {
  it('keeps every session tab and pin and adds a workspace owner', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 257 });
    await seedOwners({ db });
    await insertRow({ db, table: 'browser_tabs', row: tabRow({ overrides: { id: 't1' } }) });
    await insertRow({
      db,
      table: 'browser_tabs',
      row: tabRow({ overrides: { id: 't2', session_id: null, project_id: 'p1' } }),
    });

    const result = await migrateThrough({ db, version: 258 });

    expect(result.applied).toEqual([258]);
    expect(
      await db.select(
        'SELECT id, session_id, project_id, workspace_id FROM browser_tabs ORDER BY id',
      ),
    ).toEqual([
      { id: 't1', session_id: 's1', project_id: null, workspace_id: null },
      { id: 't2', session_id: null, project_id: 'p1', workspace_id: null },
    ]);
  });

  it('takes a workspace tab and refuses a row with no owner or two owners', async () => {
    const db = await makeMigratedTestDatabase();
    await seedOwners({ db });

    await insertRow({
      db,
      table: 'browser_tabs',
      row: tabRow({ overrides: { id: 't3', session_id: null, workspace_id: 'w1' } }),
    });
    await expect(
      insertRow({ db, table: 'browser_tabs', row: tabRow({ overrides: { session_id: null } }) }),
    ).rejects.toThrow();
    await expect(
      insertRow({
        db,
        table: 'browser_tabs',
        row: tabRow({ overrides: { id: 't4', workspace_id: 'w1' } }),
      }),
    ).rejects.toThrow();
    expect(await db.select('SELECT id FROM browser_tabs')).toEqual([{ id: 't3' }]);
  });

  it('drops the workspace tabs when the workspace goes away', async () => {
    const db = await makeMigratedTestDatabase();
    await db.execute('PRAGMA foreign_keys = ON');
    await seedOwners({ db });
    await insertRow({
      db,
      table: 'browser_tabs',
      row: tabRow({ overrides: { id: 't3', session_id: null, workspace_id: 'w1' } }),
    });

    await db.execute("DELETE FROM workspaces WHERE id = 'w1'");

    expect(await db.select('SELECT id FROM browser_tabs')).toEqual([]);
  });
});
