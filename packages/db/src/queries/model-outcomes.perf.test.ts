import { describe, expect, it } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import type { Database } from '../client';
import { AUTO_SEED_NOW, seedAutoSession, seedAutoTree } from '../test-helpers/auto-seeds';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { getModelOutcomes } from './model-outcomes';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const JOBS = 5_000;
const BRIEF_CHARS = 8_000;
const RUNS = 25;
const MINUTE_MS = 60_000;
const P95_BUDGET_MS = 150;

type SeedParams = {
  readonly branches: number;
};

const seedHeavyHistory = async ({ branches }: SeedParams): Promise<Database> => {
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
      JOBS,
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

describe('the first checks by model on a long history', () => {
  it.each([
    { name: '200 branches', branches: 200 },
    { name: 'one long lived branch', branches: 1 },
  ])('reads 5k jobs on $name within its p95 budget', async ({ branches }) => {
    const db = await seedHeavyHistory({ branches });
    const params = { db, workspaceId: WORKSPACE, sinceMs: null };
    await getModelOutcomes(params);

    const timings: Array<number> = [];
    for (let run = 0; run < RUNS; run += 1) {
      const startedAt = performance.now();
      await getModelOutcomes(params);
      timings.push(performance.now() - startedAt);
    }
    const sorted = [...timings].sort((left, right) => left - right);
    const p95 = sorted[Math.ceil(RUNS * 0.95) - 1] ?? Number.POSITIVE_INFINITY;

    expect((await getModelOutcomes(params)).length).toBeGreaterThan(0);
    expect(p95).toBeLessThan(P95_BUDGET_MS);
  });
});
