import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { migrate } from './runner';

type SeedParams = {
  readonly throughVersion?: number;
};

const seed = async ({ throughVersion }: SeedParams): Promise<Database> => {
  const db = await makeMigratedTestDatabase(
    throughVersion === undefined ? undefined : { throughVersion },
  );
  await db.execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w1', 'Harborline', 'harborline', 1, 1)",
  );
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES ('s1', 'w1', 'Reconcile the ledger', 'idle', 1, 1)",
  );
  await db.execute(
    "INSERT INTO agents (id, session_id, ordinal, name, status) VALUES ('a1', 's1', 0, 'implementer', 'failed')",
  );
  return db;
};

type InsertParams = {
  readonly db: Database;
  readonly id: string;
  readonly state?: string;
  readonly payload?: string;
};

const insert = ({ db, id, state = 'offered', payload = '{}' }: InsertParams) =>
  db.execute(
    `INSERT INTO limit_continuations
       (id, agent_id, session_id, provider, reset_at, state, payload_json, created_at, updated_at)
     VALUES (?, 'a1', 's1', 'anthropic', 10, ?, ?, 1, 1)`,
    [id, state, payload],
  );

describe('m272 limit continuations', () => {
  it('adds the table to a database left at m267 and keeps its rows', async () => {
    const db = await seed({ throughVersion: 267 });

    await migrate(db, migrations);

    await insert({ db, id: 'run-1' });
    expect(await db.select('SELECT id, automatic_starts FROM limit_continuations')).toEqual([
      { id: 'run-1', automatic_starts: 0 },
    ]);
    expect(await db.select('SELECT id FROM agents')).toEqual([{ id: 'a1' }]);
  });

  it('keeps one row per agent, a known state and a readable payload', async () => {
    const db = await seed({});
    await insert({ db, id: 'run-1' });

    await expect(insert({ db, id: 'run-2' })).rejects.toThrow(/UNIQUE/);
    await db.execute('DELETE FROM limit_continuations');
    await expect(insert({ db, id: 'run-3', state: 'waiting' })).rejects.toThrow(/CHECK/);
    await expect(insert({ db, id: 'run-4', payload: '{' })).rejects.toThrow(/CHECK/);
  });

  it('goes with its agent', async () => {
    const db = await seed({});
    await insert({ db, id: 'run-1' });

    await db.execute("DELETE FROM agents WHERE id = 'a1'");

    expect(await db.select('SELECT id FROM limit_continuations')).toEqual([]);
  });
});
