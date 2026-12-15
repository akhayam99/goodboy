import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrate } from './runner';
import { migrations } from './index';

type SpawnedRow = {
  readonly id: string;
  readonly spawned_by_run_id: string | null;
};

type DbParams = {
  readonly db: Database;
};

type SeedSpanParams = DbParams & {
  readonly runId: string;
  readonly agentId: string;
  readonly startedAt: number;
};

type SeedDelegationParams = DbParams & {
  readonly id: string;
  readonly requestId: string;
  readonly createdAt: number;
  readonly retryOf?: string | null;
  readonly isAdopted?: boolean;
};

const seedWorld = async ({ db }: DbParams): Promise<void> => {
  await db.execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('workspace', 'Harborline', 'harborline', 1, 1)",
  );
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES ('session', 'workspace', 'Settle the ledger', 'idle', 1, 1)",
  );
  await db.execute(
    "INSERT INTO agents (id, session_id, ordinal, name, status, kind) VALUES ('lead-a', 'session', 1, 'Lead', 'idle', 'auto'), ('lead-b', 'session', 2, 'Lead', 'idle', 'auto'), ('child', 'session', 3, 'Child', 'idle', 'implementer')",
  );
  await db.execute(
    `INSERT INTO auto_trees (id, root_agent_id, session_id, cap_usd, created_at, updated_at, hard_deadline_at)
     VALUES ('tree-a', 'lead-a', 'session', 5, 1, 1, 9999999), ('tree-b', 'lead-b', 'session', 5, 1, 1, 9999999)`,
  );
};

const seedSpan = async ({ db, runId, agentId, startedAt }: SeedSpanParams): Promise<void> => {
  await db.execute(
    `INSERT INTO agent_turn_spans
       (run_id, agent_id, session_id, workspace_id, step_role, provider, model, started_at, ended_at, end_reason)
     VALUES (?, ?, 'session', 'workspace', 'auto', 'anthropic', 'opus-5.5', ?, ?, 'succeeded')`,
    [runId, agentId, startedAt, startedAt + 100],
  );
};

const seedDelegation = async ({
  db,
  id,
  requestId,
  createdAt,
  retryOf = null,
  isAdopted = false,
}: SeedDelegationParams): Promise<void> => {
  await db.execute(
    `INSERT INTO auto_delegations
       (id, tree_id, generation, request_id, request_hash, batch_id, slot, child_agent_id, first_attempt_id,
        role, request_json, target_json, routing_json, state, retry_of, adopted, deadline_at, created_at)
     VALUES (?, 'tree-a', 1, ?, 'hash', ?, 0, ?, ?, 'implementer', '{}', '{}', '{}', 'accepted', ?, ?, 9999999, ?)`,
    [
      id,
      requestId,
      `batch-${id}`,
      `agent-${id}`,
      `attempt-${id}`,
      retryOf,
      isAdopted ? 1 : 0,
      createdAt,
    ],
  );
};

const spawnedOf = async ({ db }: DbParams): Promise<Readonly<Record<string, string | null>>> => {
  const rows = await db.select<SpawnedRow>(
    'SELECT id, spawned_by_run_id FROM auto_delegations ORDER BY id',
  );
  return Object.fromEntries(rows.map((row) => [row.id, row.spawned_by_run_id]));
};

const seedOldDatabase = async (): Promise<Database> => {
  const db = await makeMigratedTestDatabase({ throughVersion: 260 });
  await seedWorld({ db });
  await seedSpan({ db, runId: 'run-1', agentId: 'lead-a', startedAt: 1_000 });
  await seedSpan({ db, runId: 'run-2', agentId: 'lead-a', startedAt: 2_000 });
  await seedSpan({ db, runId: 'run-b1', agentId: 'lead-b', startedAt: 1_500 });
  await db.execute(
    `INSERT INTO auto_outbox (id, tree_id, generation, kind, join_key, payload_json, state, accepted_run_id, created_at)
     VALUES ('outbox-1', 'tree-a', 1, 'results', 'join-1', '{}', 'accepted', 'run-pending', 1)`,
  );
  await seedDelegation({ db, id: 'd-auto-span', requestId: 'auto-run-1', createdAt: 2_500 });
  await seedDelegation({
    db,
    id: 'd-auto-outbox',
    requestId: 'auto-run-pending',
    createdAt: 3_000,
  });
  await seedDelegation({ db, id: 'd-auto-foreign', requestId: 'auto-run-b1', createdAt: 2_600 });
  await seedDelegation({ db, id: 'd-named', requestId: 'r1', createdAt: 2_100 });
  await seedDelegation({ db, id: 'd-pre-span', requestId: 'r0', createdAt: 500 });
  await seedDelegation({
    db,
    id: 'd-continue',
    requestId: 'continue-d-named',
    createdAt: 2_200,
    retryOf: 'd-named',
  });
  await seedDelegation({
    db,
    id: 'd-adopted',
    requestId: 'adopt-1',
    createdAt: 2_300,
    isAdopted: true,
  });
  return db;
};

describe('m261 delegation spawned by run', () => {
  it('takes the run of the request id, else the latest Lead span before the row', async () => {
    const db = await seedOldDatabase();

    await migrate(db, migrations);

    expect(await spawnedOf({ db })).toEqual({
      'd-auto-span': 'run-1',
      'd-auto-outbox': 'run-pending',
      'd-auto-foreign': 'run-2',
      'd-named': 'run-2',
      'd-pre-span': null,
      'd-continue': null,
      'd-adopted': null,
    });
  });

  it('leaves the column null on a fresh install', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorld({ db });
    await seedDelegation({ db, id: 'd-new', requestId: 'r1', createdAt: 2_000 });

    expect(await spawnedOf({ db })).toEqual({ 'd-new': null });
  });

  it('changes nothing when the backfill statements run again', async () => {
    const db = await seedOldDatabase();
    await migrate(db, migrations);
    const first = await spawnedOf({ db });

    const sql = migrations.find((migration) => migration.version === 261)?.sql ?? '';
    const statements = sql
      .slice(sql.indexOf('UPDATE'))
      .split(';')
      .filter((statement) => statement.trim() !== '');
    for (const statement of statements) {
      await db.execute(statement);
    }

    expect(await spawnedOf({ db })).toEqual(first);
  });
});
