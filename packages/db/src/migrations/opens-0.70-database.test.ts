import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { foreignKeyViolations, selectRows, type Row } from '../test-helpers/migration-rows';
import { seedSearchWorld } from '../test-helpers/search-fixtures';
import { seedSlackWorkspace } from '../test-helpers/team-seeds';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { migrate } from './runner';
import { runRuntimeMigrations } from './runRuntimeMigrations';

const LAST_OF_0_70 = 271;
const LAST_OF_0_71 = 273;
const ADDED = [
  'limit_continuations',
  'meeting_search',
  'meeting_search_config',
  'meeting_search_content',
  'meeting_search_data',
  'meeting_search_docs',
  'meeting_search_docsize',
  'meeting_search_idx',
  'team_agent_writes',
  'team_channels',
  'team_marks',
];

type Params = {
  readonly db: Database;
};

const tablesOf = async ({ db }: Params): Promise<ReadonlyArray<string>> =>
  (
    await db.select<{ readonly name: string }>(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
         AND name <> 'schema_version' ORDER BY name`,
    )
  ).map((table) => table.name);

type RowsParams = Params & {
  readonly tables: ReadonlyArray<string>;
};

const rowsOf = async ({
  db,
  tables,
}: RowsParams): Promise<ReadonlyMap<string, ReadonlyArray<Row>>> => {
  const rows = new Map<string, ReadonlyArray<Row>>();
  for (const table of tables) {
    rows.set(table, await selectRows({ db, table, orderBy: '1' }));
  }
  return rows;
};

describe('a database of 0.70', () => {
  it('opens in this version with every row it had', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: LAST_OF_0_70 });
    await seedSearchWorld({ db });
    await seedSlackWorkspace({ db, id: 'acme', userId: 'U1', followed: ['C1', 'C2'] });
    const tables = await tablesOf({ db });
    const before = await rowsOf({ db, tables });
    expect([...before.values()].filter((rows) => rows.length > 0).length).toBeGreaterThan(15);

    await migrate(db, migrations);

    expect(await rowsOf({ db, tables })).toEqual(before);
    expect((await tablesOf({ db })).filter((table) => !tables.includes(table))).toEqual(ADDED);
    expect(await foreignKeyViolations(db)).toEqual([]);
  });
});

describe('a database of 0.71', () => {
  it('is copied whole before the search of meetings is added', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: LAST_OF_0_71 });
    await seedSearchWorld({ db });
    const before = await tablesOf({ db });
    const copies: Array<{ readonly from: number; readonly tables: ReadonlyArray<string> }> = [];

    await runRuntimeMigrations({
      databasePath: '/fake/data.db',
      db,
      storage: {
        list: async () => [],
        remove: async () => undefined,
        secure: async () => undefined,
        snapshot: async ({ currentVersion }) => {
          copies.push({ from: currentVersion, tables: await tablesOf({ db }) });
        },
      },
    });

    expect(copies).toEqual([{ from: LAST_OF_0_71, tables: before }]);
    expect(before).not.toContain('meeting_search_docs');
    expect(await tablesOf({ db })).toContain('meeting_search_docs');
  });
});
