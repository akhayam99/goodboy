import { describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type AutoAttemptId,
  type AutoBatchId,
  type AutoDelegationId,
  type AutoRequestId,
  type AutoTreeId,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';
import { runDatabaseHygiene } from '../maintenance/runDatabaseHygiene';
import {
  AUTO_SEED_DAY_MS,
  AUTO_SEED_NOW,
  AUTO_SEED_SESSION,
  seedAutoSession,
  seedAutoTree,
} from '../test-helpers/auto-seeds';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { insertAutoDelegationStatement, type AutoOutcome } from './auto-delegations';
import { getModelOutcomes, type ModelOutcomeRow, type ModelOutcomes } from './model-outcomes';
import { purgeSessionForDelete } from './session';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const TREE = brandId<AutoTreeId>({ value: 'tree-1' });
const NOW = AUTO_SEED_NOW;
const DAY = AUTO_SEED_DAY_MS;
const MINUTE = 60_000;

type Verdict = 'green' | 'red' | 'not_checked';

type JobSeed = {
  readonly id: string;
  readonly at: number;
  readonly role?: string;
  readonly provider?: string;
  readonly model?: string;
  readonly outcome?: AutoOutcome | null;
  readonly verdict?: Verdict | null;
  readonly files?: number;
  readonly lines?: number;
  readonly costUsd?: number | null;
  readonly attempts?: number;
  readonly runs?: number;
  readonly settledAt?: number;
  readonly branch?: string;
  readonly difficulty?: string;
  readonly replaces?: string;
  readonly retryOf?: string;
  readonly from?: 'auto' | 'auto-message' | 'user';
  readonly reviseOf?: string;
  readonly isAdopted?: boolean;
  readonly failovers?: ReadonlyArray<string>;
};

type SeedParams = {
  readonly db: Database;
  readonly job: JobSeed;
};

const seedJob = async ({ db, job }: SeedParams): Promise<void> => {
  const outcome = job.outcome === undefined ? 'completed' : job.outcome;
  const endedAt = job.at + 10 * MINUTE;
  const attempts = job.attempts ?? 1;
  const runs = job.runs ?? attempts;
  const insert = insertAutoDelegationStatement({
    delegation: {
      id: brandId<AutoDelegationId>({ value: job.id }),
      treeId: TREE,
      generation: 1,
      requestId: brandId<AutoRequestId>({ value: `request-${job.id}` }),
      requestHash: job.id,
      batchId: brandId<AutoBatchId>({ value: `batch-${job.id}` }),
      slot: 0,
      childAgentId: brandId<AgentId>({ value: `agent-${job.id}` }),
      firstAttemptId: brandId<AutoAttemptId>({ value: `${job.id}-1` }),
      role: job.role ?? 'implementer',
      request: {
        task: 'Round ledger-core totals',
        ...(job.difficulty !== undefined && { difficulty: job.difficulty }),
        ...(job.replaces !== undefined && { replaces: job.replaces }),
        ...(job.from !== undefined && { continueWith: { from: job.from, text: 'Go on' } }),
      },
      target: { mountId: 'mount-ledger-core', branch: job.branch ?? `fix/${job.id}` },
      routing: {
        provider: job.provider ?? 'anthropic',
        model: job.model ?? 'claude-sonnet-5-5',
        effort: 'medium',
        ...(job.failovers !== undefined && { failovers: job.failovers }),
      },
      state: 'accepted',
      retryOf: job.retryOf === undefined ? null : brandId<AutoDelegationId>({ value: job.retryOf }),
      reviseOf: job.reviseOf ?? null,
      baseRevision: null,
      isAdopted: job.isAdopted ?? false,
      spawnedByRunId: null,
      deadlineAt: job.at + DAY,
      nowMs: job.at,
    },
  });
  await db.execute(insert.sql, insert.params);
  for (let ordinal = 1; ordinal <= attempts; ordinal += 1) {
    await db.execute(
      `INSERT INTO auto_attempts
         (id, delegation_id, tree_id, generation, ordinal, state, outcome, run_id, started_at,
          ended_at)
       VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`,
      [
        `${job.id}-${ordinal}`,
        job.id,
        TREE,
        ordinal,
        outcome === null ? 'running' : 'ended',
        outcome,
        ordinal <= runs ? `run-${job.id}-${ordinal}` : null,
        job.at,
        outcome === null ? null : endedAt,
      ],
    );
  }
  if (outcome === null) {
    await db.execute(`UPDATE auto_delegations SET state = 'running' WHERE id = ?`, [job.id]);
    return;
  }
  const verdict = job.verdict === undefined ? 'green' : job.verdict;
  const files = job.files ?? 1;
  await db.execute(
    `UPDATE auto_delegations
        SET state = 'settled', outcome = ?, settled_at = ?, result_json = ? WHERE id = ?`,
    [
      outcome,
      job.settledAt ?? endedAt,
      JSON.stringify({
        verified: {
          ...(files > 0 && { changedTotals: { files, added: 4, removed: 2 } }),
          ...(job.lines !== undefined && { changedLines: job.lines }),
          ...(verdict !== null && { checksRun: { verdict, reason: null, commit: 'abc123' } }),
        },
        cost: { usd: job.costUsd === undefined ? 0.5 : job.costUsd, basis: 'reported' },
      }),
      job.id,
    ],
  );
};

type WorldParams = {
  readonly jobs: ReadonlyArray<JobSeed>;
};

const worldOf = async ({ jobs }: WorldParams): Promise<Database> => {
  const db = await makeMigratedTestDatabase();
  await seedAutoSession({ db });
  await seedAutoTree({ db });
  for (const job of jobs) {
    await seedJob({ db, job });
  }
  return db;
};

type ReadParams = {
  readonly db: Database;
  readonly sinceMs?: number | null;
};

const read = ({ db, sinceMs = null }: ReadParams): Promise<ModelOutcomes> =>
  getModelOutcomes({ db, workspaceId: WORKSPACE, sinceMs });

const outcomesOf = async ({ jobs }: WorldParams): Promise<ModelOutcomes> =>
  read({ db: await worldOf({ jobs }) });

const onlyRow = (outcomes: ModelOutcomes): ModelOutcomeRow | undefined => {
  expect(outcomes.rows).toHaveLength(1);
  return outcomes.rows[0];
};

describe('job results by model', () => {
  it('returns no rows for a workspace with no jobs', async () => {
    expect(await outcomesOf({ jobs: [] })).toEqual({
      jobs: 0,
      verdictJobs: 0,
      checkedJobs: 0,
      movedJobs: 0,
      rows: [],
    });
  });

  it('counts each role, provider and model on its own row, in role order then by jobs', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW, role: 'docs' },
        { id: 'b', at: NOW, model: 'claude-opus-5-5', verdict: 'red', costUsd: 2 },
        { id: 'c', at: NOW },
        { id: 'd', at: NOW, verdict: 'red', costUsd: 1.25 },
        { id: 'e', at: NOW, provider: 'cursor' },
      ],
    });

    expect(
      outcomes.rows.map((row) => [row.role, row.provider, row.model, row.jobs, row.firstGreenJobs]),
    ).toEqual([
      ['implementer', 'anthropic', 'claude-sonnet-5-5', 2, 1],
      ['implementer', 'anthropic', 'claude-opus-5-5', 1, 0],
      ['implementer', 'cursor', 'claude-sonnet-5-5', 1, 1],
      ['docs', 'anthropic', 'claude-sonnet-5-5', 1, 1],
    ]);
    expect(outcomes).toMatchObject({ jobs: 5, verdictJobs: 5, checkedJobs: 5, movedJobs: 0 });
    expect(outcomes.rows[0]).toMatchObject({
      pricedJobs: 2,
      pricedGreenJobs: 1,
      pricedCostUsd: 1.75,
    });
  });

  it('keeps a job with no verdict in the count and out of the checked jobs', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW },
        { id: 'b', at: NOW, verdict: 'not_checked' },
        { id: 'c', at: NOW, verdict: null },
      ],
    });

    expect(onlyRow(outcomes)).toMatchObject({ jobs: 3, checkedJobs: 1, firstGreenJobs: 1 });
    expect(outcomes.verdictJobs).toBe(1);
  });

  it('leaves out of the checked jobs one that changed no file, and keeps one known by its lines', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW, files: 0 },
        { id: 'b', at: NOW, files: 0, lines: 0 },
        { id: 'c', at: NOW, files: 0, lines: 12 },
      ],
    });

    expect(onlyRow(outcomes)).toMatchObject({ jobs: 3, checkedJobs: 1 });
    expect(outcomes.verdictJobs).toBe(3);
  });

  it('reads a red fixed by a continuation as red first, continued, and green at the end', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW, verdict: 'red', costUsd: 0.75, branch: 'fix/rounding' },
        {
          id: 'b',
          at: NOW + 20 * MINUTE,
          retryOf: 'a',
          from: 'auto',
          costUsd: 0.25,
          branch: 'fix/rounding',
        },
      ],
    });

    expect(onlyRow(outcomes)).toMatchObject({
      jobs: 1,
      checkedJobs: 1,
      firstGreenJobs: 0,
      completedJobs: 1,
      continuedJobs: 1,
      pricedJobs: 1,
      pricedGreenJobs: 1,
      pricedCostUsd: 1,
    });
  });

  it('counts a user message, a Lead message after the end and a plain retry as continued, not one sent mid-work', async () => {
    const later = NOW + 20 * MINUTE;
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW },
        { id: 'a2', at: later, retryOf: 'a', from: 'user' },
        { id: 'b', at: NOW },
        { id: 'b2', at: later, retryOf: 'b', from: 'auto' },
        { id: 'c', at: NOW },
        { id: 'c2', at: later, retryOf: 'c' },
        { id: 'd', at: NOW },
        { id: 'd2', at: later, retryOf: 'd', from: 'auto-message' },
        { id: 'e', at: NOW },
      ],
    });

    expect(onlyRow(outcomes)).toMatchObject({ jobs: 5, completedJobs: 5, continuedJobs: 3 });
  });

  it('leaves a job that moved between models out of every row and counts it apart', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW },
        { id: 'b', at: NOW, failovers: ['Moved to Codex'] },
        { id: 'c', at: NOW },
        {
          id: 'c2',
          at: NOW + 20 * MINUTE,
          retryOf: 'c',
          from: 'auto',
          failovers: ['Moved to Codex'],
        },
      ],
    });

    expect(onlyRow(outcomes)?.jobs).toBe(1);
    expect(outcomes).toMatchObject({ jobs: 1, movedJobs: 2 });
  });

  it('does not blame a job for a branch whose last checks were red when it started', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW, model: 'claude-haiku-5-5', verdict: 'red', branch: 'fix/rounding' },
        { id: 'b', at: NOW + DAY, verdict: 'red', branch: 'fix/rounding' },
        { id: 'c', at: NOW + DAY, verdict: 'red', branch: 'fix/export' },
        { id: 'd', at: NOW + 2 * DAY, role: 'git', verdict: 'green', branch: 'fix/rounding' },
        { id: 'e', at: NOW + 3 * DAY, verdict: 'green', branch: 'fix/rounding' },
      ],
    });

    const sonnet = outcomes.rows.find((row) => row.model === 'claude-sonnet-5-5');
    expect(sonnet).toMatchObject({ jobs: 3, checkedJobs: 2, firstGreenJobs: 1 });
  });

  it('knows a branch was red even when both jobs settled together after the second one ended', async () => {
    const settledAt = NOW + DAY;
    const outcomes = await outcomesOf({
      jobs: [
        {
          id: 'a',
          at: NOW,
          model: 'claude-haiku-5-5',
          verdict: 'red',
          branch: 'fix/rounding',
          settledAt,
        },
        { id: 'b', at: NOW + 30 * MINUTE, verdict: 'red', branch: 'fix/rounding', settledAt },
      ],
    });

    const sonnet = outcomes.rows.find((row) => row.model === 'claude-sonnet-5-5');
    expect(sonnet).toMatchObject({ jobs: 1, checkedJobs: 0 });
  });

  it('keeps a job that takes over the work of another out of the checked jobs', async () => {
    const outcomes = await outcomesOf({ jobs: [{ id: 'b', at: NOW, replaces: 'gone' }] });

    expect(onlyRow(outcomes)).toMatchObject({ jobs: 1, checkedJobs: 0, completedJobs: 1 });
  });

  it('ignores stopped jobs, revisions, adopted chats, other roles, open jobs and unknown models', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'stopped', at: NOW, outcome: 'stopped' },
        { id: 'revision', at: NOW, reviseOf: 'plan-1' },
        { id: 'adopted', at: NOW, isAdopted: true },
        { id: 'after-adopted', at: NOW + DAY, retryOf: 'adopted', from: 'user' },
        { id: 'detached', at: NOW, from: 'user' },
        { id: 'scribe', at: NOW, role: 'scribe' },
        { id: 'git', at: NOW, role: 'git' },
        { id: 'scout', at: NOW, role: 'scout' },
        { id: 'open', at: NOW, outcome: null },
        { id: 'no-model', at: NOW, model: '' },
        { id: 'odd-provider', at: NOW, provider: 'northwind' },
      ],
    });

    expect(outcomes.rows).toEqual([]);
    expect(outcomes.jobs).toBe(0);
  });

  it('counts failed, timed out and blocked jobs as unfinished', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW, outcome: 'failed', verdict: null },
        { id: 'b', at: NOW, outcome: 'timed_out', verdict: null },
        { id: 'c', at: NOW, outcome: 'blocked', verdict: null },
        { id: 'd', at: NOW },
      ],
    });

    expect(onlyRow(outcomes)).toMatchObject({ jobs: 4, completedJobs: 1, unfinishedJobs: 3 });
  });

  it('starts a job at the first agent that ran, never at a start that failed', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW, outcome: 'failed', runs: 0, provider: 'codex', model: 'gpt-5.5' },
        { id: 'b', at: NOW, outcome: 'failed', runs: 0, provider: 'codex', model: 'gpt-5.5' },
        { id: 'b2', at: NOW + 20 * MINUTE, retryOf: 'b' },
        { id: 'c', at: NOW },
        { id: 'c2', at: NOW + 20 * MINUTE, retryOf: 'c', outcome: 'stopped', attempts: 0 },
      ],
    });

    expect(onlyRow(outcomes)).toMatchObject({
      provider: 'anthropic',
      jobs: 2,
      continuedJobs: 0,
      unfinishedJobs: 0,
      pricedJobs: 2,
    });
  });

  it('prices only a job whose whole cost is known: one attempt, no zero', async () => {
    const later = NOW + 20 * MINUTE;
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'known', at: NOW, costUsd: 0.4 },
        { id: 'two-attempts', at: NOW, attempts: 2 },
        { id: 'no-cost', at: NOW, costUsd: null },
        { id: 'zero-cost', at: NOW, costUsd: 0 },
        { id: 'zero-after', at: NOW },
        {
          id: 'zero-after-2',
          at: later,
          retryOf: 'zero-after',
          from: 'auto',
          outcome: 'failed',
          verdict: null,
          costUsd: 0,
        },
        { id: 'still-open', at: NOW },
        { id: 'still-open-2', at: later, retryOf: 'still-open', from: 'user', outcome: null },
      ],
    });

    expect(onlyRow(outcomes)).toMatchObject({
      jobs: 6,
      checkedJobs: 6,
      continuedJobs: 2,
      pricedJobs: 1,
      pricedGreenJobs: 1,
      pricedCostUsd: 0.4,
    });
  });

  it('charges a red job redone by another model to the model that failed it', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW, verdict: 'red', costUsd: 0.2 },
        { id: 'a2', at: NOW + 20 * MINUTE, retryOf: 'a', verdict: 'red', costUsd: 0.1 },
        { id: 'a3', at: NOW + 40 * MINUTE, retryOf: 'a2', model: 'opus', costUsd: 3 },
        { id: 'b', at: NOW, costUsd: 0.5 },
      ],
    });

    const row = onlyRow(outcomes);
    expect(row).toMatchObject({ jobs: 2, pricedJobs: 2, pricedGreenJobs: 1 });
    expect(row?.pricedCostUsd).toBeCloseTo(0.8);
  });

  it('counts the difficulty the Lead gave only where it is one of the three known ones', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW, difficulty: 'heavy' },
        { id: 'b', at: NOW, difficulty: 'light' },
        { id: 'c', at: NOW, difficulty: 'unknown' },
        { id: 'd', at: NOW },
      ],
    });

    expect(onlyRow(outcomes)).toMatchObject({ jobs: 4, knownDifficultyJobs: 2, heavyJobs: 1 });
  });

  it('puts a job in the window it finished in, with its later work counted whenever it came', async () => {
    const db = await worldOf({
      jobs: [
        { id: 'old', at: NOW - 40 * DAY },
        { id: 'old-2', at: NOW - DAY, retryOf: 'old', from: 'user' },
        { id: 'recent', at: NOW - 3 * DAY },
        { id: 'recent-2', at: NOW, retryOf: 'recent', from: 'user' },
        { id: 'edge', at: NOW - 7 * DAY - 10 * MINUTE },
      ],
    });

    expect(onlyRow(await read({ db }))).toMatchObject({ jobs: 3, continuedJobs: 2 });
    expect(onlyRow(await read({ db, sinceMs: NOW - 7 * DAY }))).toMatchObject({
      jobs: 2,
      continuedJobs: 1,
    });
  });

  it('keeps the jobs of a deleted session, after 200 days of cleanups, and never another workspace', async () => {
    const db = await worldOf({
      jobs: [
        { id: 'a', at: NOW, verdict: 'red' },
        { id: 'b', at: NOW },
      ],
    });
    const before = await read({ db });

    await purgeSessionForDelete({ db, id: AUTO_SEED_SESSION });
    await runDatabaseHygiene({ db, now: NOW + 200 * DAY });

    expect(before.jobs).toBe(2);
    expect(await read({ db })).toEqual(before);
    expect(
      await getModelOutcomes({
        db,
        workspaceId: brandId<WorkspaceId>({ value: 'workspace-northwind' }),
        sinceMs: null,
      }),
    ).toMatchObject({ jobs: 0, rows: [] });
  });

  it('ends on delegations that point at each other', async () => {
    const db = await worldOf({
      jobs: [
        { id: 'a', at: NOW },
        { id: 'b', at: NOW + DAY, retryOf: 'a' },
        { id: 'c', at: NOW },
      ],
    });
    await db.execute(`UPDATE auto_delegations SET retry_of = 'b' WHERE id = 'a'`);

    expect((await read({ db })).jobs).toBe(1);
  });
});
