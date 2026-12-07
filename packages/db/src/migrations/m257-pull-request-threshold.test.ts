import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { seedAutoSession, seedAutoTree } from '../test-helpers/auto-seeds';
import { migrateThrough } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { m257PullRequestThreshold } from './m257-pull-request-threshold';

const HARBORLINE = 'workspace-harborline';
const NORTHWIND = 'workspace-northwind';

type DatabaseParams = {
  readonly db: Database;
};

type ValueParams = DatabaseParams & {
  readonly workspaceId: string;
  readonly key: string;
  readonly value: string;
};

const putValue = ({ db, workspaceId, key, value }: ValueParams): Promise<unknown> =>
  db.execute(
    'INSERT INTO workspace_values (workspace_id, key, value, updated_at) VALUES (?, ?, ?, 1)',
    [workspaceId, key, value],
  );

const seedWorld = async ({ db }: DatabaseParams): Promise<void> => {
  await seedAutoSession({ db });
  await seedAutoTree({ db });
  await db.execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
    [NORTHWIND, 'Northwind', 'northwind'],
  );
};

type ReadParams = DatabaseParams & {
  readonly key: string;
};

const valuesOf = ({ db, key }: ReadParams): Promise<ReadonlyArray<unknown>> =>
  db.select('SELECT workspace_id, value FROM workspace_values WHERE key = ? ORDER BY 1', [key]);

const treeRowsOf = ({ db }: DatabaseParams): Promise<ReadonlyArray<unknown>> =>
  db.select('SELECT id, permissions FROM auto_trees ORDER BY id');

describe('m257 moves the stored pull request row into the Settings threshold', () => {
  it('turns a workspace that asked before a pull request into Never and drops the old row', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 256 });
    await seedWorld({ db });
    await putValue({
      db,
      workspaceId: HARBORLINE,
      key: 'auto.permissions',
      value: JSON.stringify({ pullRequest: 'ask', push: 'ask' }),
    });
    await putValue({
      db,
      workspaceId: NORTHWIND,
      key: 'auto.permissions',
      value: JSON.stringify({ pullRequest: 'allow' }),
    });

    await migrateThrough({ db, version: 257 });

    expect(await valuesOf({ db, key: 'reach.pullRequest' })).toEqual([
      { workspace_id: HARBORLINE, value: '"never"' },
    ]);
    expect(await valuesOf({ db, key: 'auto.permissions' })).toEqual([
      { workspace_id: HARBORLINE, value: '{"push":"ask"}' },
      { workspace_id: NORTHWIND, value: '{}' },
    ]);
  });

  it('turns the workspace of a Lead that asked before a pull request into Never', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 256 });
    await seedWorld({ db });
    await db.execute("UPDATE auto_trees SET permissions = ? WHERE id = 'tree-1'", [
      JSON.stringify({ pullRequest: 'ask', forcePush: 'ask' }),
    ]);

    await migrateThrough({ db, version: 257 });

    expect(await valuesOf({ db, key: 'reach.pullRequest' })).toEqual([
      { workspace_id: HARBORLINE, value: '"never"' },
    ]);
    expect(await treeRowsOf({ db })).toEqual([
      { id: 'tree-1', permissions: '{"forcePush":"ask"}' },
    ]);
  });

  it('leaves a workspace with no stored pull request row on the default threshold', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 256 });
    await seedWorld({ db });

    await migrateThrough({ db, version: 257 });

    expect(await valuesOf({ db, key: 'reach.pullRequest' })).toEqual([]);
  });

  it('runs again on a copy it already ran on and changes nothing', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 256 });
    await seedWorld({ db });
    await putValue({
      db,
      workspaceId: HARBORLINE,
      key: 'auto.permissions',
      value: JSON.stringify({ pullRequest: 'ask' }),
    });
    await migrateThrough({ db, version: 257 });

    await db.exec(m257PullRequestThreshold);

    expect(await valuesOf({ db, key: 'reach.pullRequest' })).toEqual([
      { workspace_id: HARBORLINE, value: '"never"' },
    ]);
  });

  it('registers the migration at 257', () => {
    expect(migrations.find((candidate) => candidate.version === 257)?.sql).toBe(
      m257PullRequestThreshold,
    );
  });
});
