import { describe, expect, it } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { countedReads } from '@goodboy/types/testing';
import type { Database } from '../client';
import { AUTO_SEED_NOW, seedAutoSession, seedAutoTree } from '../test-helpers/auto-seeds';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { getModelOutcomes } from './model-outcomes';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const JOBS = 400;
const BRIEF_CHARS = 200;
const MINUTE_MS = 60_000;
const MOST_FOR_TWICE_THE_JOBS = 2.3;

type SeedParams = {
  readonly jobs: number;
  readonly branches: number;
};

const seedHeavyHistory = async ({ jobs, branches }: SeedParams): Promise<Database> => {
  const db = await makeMigratedTestDatabase();
  await seedAutoSession({ db });
  await seedAutoTree({ db });
  await db.execute(
    `WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < ? - 1)
     INSERT INTO auto_delegations
       (id, tree_id, generation, request_id, request_hash, batch_id, slot, child_agent_id,
        first_attempt_id, role, request_json, target_json, routing_json, state, outcome,
        deadline_at, result_json, created_at, settled_at)
     SELECT 'd-' || i, 'tree-1', 1, 'r-' || i, 'h', 'b-' || i, 0, 'c-' || i, 'd-' || i || '-1',
            CASE i % 4 WHEN 0 THEN 'tester' WHEN 1 THEN 'docs' ELSE 'implementer' END,
            json_object('task', ?, 'difficulty', 'standard'),
            json_object('mountId', 'mount-ledger-core', 'branch', 'fix/' || (i % ?)),
            json_object('provider', 'anthropic',
                        'model', CASE i % 3 WHEN 0 THEN 'opus' ELSE 'sonnet' END),
            'settled', 'completed', ? + i * ?,
            json_object('verified', json_object('changedLines', 20, 'checksRun',
                          json_object('verdict', CASE i % 5 WHEN 0 THEN 'red' ELSE 'green' END)),
                        'cost', json_object('usd', 0.5)),
            ? + i * ?, ? + i * ? + 30000
       FROM n`,
    [
      jobs,
      'x'.repeat(BRIEF_CHARS),
      branches,
      AUTO_SEED_NOW,
      MINUTE_MS,
      AUTO_SEED_NOW,
      MINUTE_MS,
      AUTO_SEED_NOW,
      MINUTE_MS,
    ],
  );
  await db.execute(
    `INSERT INTO auto_attempts
       (id, delegation_id, tree_id, generation, ordinal, state, outcome, run_id, started_at, ended_at)
     SELECT first_attempt_id, id, tree_id, 1, 1, 'ended', 'completed', 'run-' || id, created_at,
            settled_at
       FROM auto_delegations`,
  );
  await db.execute(
    `INSERT INTO agent_turn_spans
       (run_id, workspace_id, step_role, provider, model, started_at, ended_at, end_reason)
     SELECT 'run-' || id, ?, role, 'anthropic', json_extract(routing_json, '$.model'), created_at,
            settled_at, 'succeeded'
       FROM auto_delegations`,
    [WORKSPACE],
  );
  return db;
};

type Reading = Readonly<{
  reads: number;
  statements: ReadonlyArray<string>;
  plan: ReadonlyArray<string>;
}>;

const readingOf = async ({ jobs, branches }: SeedParams): Promise<Reading> => {
  const db = await seedHeavyHistory({ jobs, branches });
  const statements: Array<string> = [];
  const readsPerSelect: Array<() => number> = [];
  const counting: Database = {
    ...db,
    select: async <T>(sql: string, params: ReadonlyArray<unknown> = []) => {
      statements.push(sql);
      const { value, reads } = countedReads({ value: await db.select<T>(sql, params) });
      readsPerSelect.push(reads);
      return value;
    },
  };
  const rows = await getModelOutcomes({ db: counting, workspaceId: WORKSPACE, sinceMs: null });
  expect(rows.length).toBeGreaterThan(0);
  const plan = await db.select<{ readonly detail: string }>(
    `EXPLAIN QUERY PLAN ${statements[0] ?? ''}`,
    [WORKSPACE],
  );
  return {
    reads: readsPerSelect.reduce((total, reads) => total + reads(), 0),
    statements,
    plan: plan.map((row) => row.detail),
  };
};

describe('the first checks by model on a long history', () => {
  it.each([
    { name: 'many branches', branches: 40 },
    { name: 'one long lived branch', branches: 1 },
  ])('reads about twice as much for twice the jobs on $name', async ({ branches }) => {
    const once = await readingOf({ jobs: JOBS, branches });
    const twice = await readingOf({ jobs: JOBS * 2, branches });

    expect(twice.reads / once.reads).toBeLessThan(MOST_FOR_TWICE_THE_JOBS);
    expect(twice.statements).toHaveLength(1);
  });

  it('walks an index on every table', async () => {
    const { plan } = await readingOf({ jobs: JOBS, branches: 40 });

    expect(plan.filter((step) => step.startsWith('SCAN') && !step.includes('INDEX'))).toEqual([]);
  });
});
