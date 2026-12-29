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
import { getModelOutcomes, type ModelOutcomeRow } from './model-outcomes';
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
  readonly attempts?: number;
  readonly runs?: number;
  readonly settledAt?: number;
  readonly branch?: string;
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
        ...(job.replaces !== undefined && { replaces: job.replaces }),
        ...(job.from !== undefined && { continueWith: { from: job.from, text: 'Go on' } }),
      },
      target: { mountId: 'mount-ledger-core', branch: job.branch ?? `fix/${job.id}` },
      routing: {
        provider: job.provider ?? 'anthropic',
        model: 'sonnet-5.5',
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
    if (ordinal <= runs && outcome !== null) {
      await db.execute(
        `INSERT INTO agent_turn_spans
           (run_id, workspace_id, step_role, provider, model, started_at, ended_at, end_reason)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'succeeded')`,
        [
          `run-${job.id}-${ordinal}`,
          WORKSPACE,
          job.role ?? 'implementer',
          job.provider ?? 'anthropic',
          job.model ?? 'claude-sonnet-5-5',
          job.at,
          endedAt,
        ],
      );
    }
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

const read = ({ db, sinceMs = null }: ReadParams): Promise<ReadonlyArray<ModelOutcomeRow>> =>
  getModelOutcomes({ db, workspaceId: WORKSPACE, sinceMs });

const outcomesOf = async ({ jobs }: WorldParams): Promise<ReadonlyArray<ModelOutcomeRow>> =>
  read({ db: await worldOf({ jobs }) });

const sonnetWith = (counts: Pick<ModelOutcomeRow, 'checkedJobs' | 'firstGreenJobs'>) => ({
  role: 'implementer',
  provider: 'anthropic',
  model: 'claude-sonnet-5-5',
  ...counts,
});

describe('the first checks of a job, by model', () => {
  it('returns no rows for a workspace with no jobs', async () => {
    expect(await outcomesOf({ jobs: [] })).toEqual([]);
  });

  it('counts each role, provider and model on its own row, named as the turn ran', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW, role: 'docs' },
        { id: 'b', at: NOW, model: 'claude-opus-5-5', verdict: 'red' },
        { id: 'c', at: NOW },
        { id: 'd', at: NOW, verdict: 'red' },
        { id: 'e', at: NOW, provider: 'cursor' },
      ],
    });

    expect(
      outcomes.map((row) => [
        row.role,
        row.provider,
        row.model,
        row.firstGreenJobs,
        row.checkedJobs,
      ]),
    ).toEqual([
      ['docs', 'anthropic', 'claude-sonnet-5-5', 1, 1],
      ['implementer', 'anthropic', 'claude-opus-5-5', 0, 1],
      ['implementer', 'anthropic', 'claude-sonnet-5-5', 1, 2],
      ['implementer', 'cursor', 'claude-sonnet-5-5', 1, 1],
    ]);
  });

  it('leaves out a job with no verdict and one that changed no file, and keeps one known by its lines', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW },
        { id: 'b', at: NOW, verdict: 'not_checked' },
        { id: 'c', at: NOW, verdict: null },
        { id: 'd', at: NOW, files: 0 },
        { id: 'e', at: NOW, files: 0, lines: 0 },
        { id: 'f', at: NOW, files: 0, lines: 12 },
      ],
    });

    expect(outcomes).toEqual([sonnetWith({ checkedJobs: 2, firstGreenJobs: 2 })]);
  });

  it('keeps a red as red after a continuation or another model fixed it', async () => {
    const later = NOW + 20 * MINUTE;
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW, verdict: 'red', branch: 'fix/rounding' },
        { id: 'a2', at: later, retryOf: 'a', from: 'auto', branch: 'fix/rounding' },
        { id: 'b', at: NOW, verdict: 'red', branch: 'fix/export' },
        { id: 'b2', at: later, retryOf: 'b', model: 'claude-opus-5-5', branch: 'fix/export' },
      ],
    });

    expect(outcomes).toEqual([sonnetWith({ checkedJobs: 2, firstGreenJobs: 0 })]);
  });

  it('leaves out a job that moved to another model before its checks', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW },
        { id: 'b', at: NOW, failovers: ['Moved to Codex'] },
      ],
    });

    expect(outcomes).toEqual([sonnetWith({ checkedJobs: 1, firstGreenJobs: 1 })]);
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

    expect(outcomes).toContainEqual(sonnetWith({ checkedJobs: 2, firstGreenJobs: 1 }));
  });

  it('knows a branch was red even when both jobs settled together after the second one ended', async () => {
    const settledAt = NOW + DAY;
    const red = { verdict: 'red', branch: 'fix/rounding', settledAt } as const;
    const outcomes = await outcomesOf({
      jobs: [
        { ...red, id: 'a', at: NOW, model: 'claude-haiku-5-5' },
        { ...red, id: 'b', at: NOW + 30 * MINUTE },
      ],
    });

    expect(outcomes.map((row) => row.model)).toEqual(['claude-haiku-5-5']);
  });

  it('ignores work that was stopped, unfinished, handed over, revised, adopted, read only or unknown', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'stopped', at: NOW, outcome: 'stopped' },
        { id: 'failed', at: NOW, outcome: 'failed' },
        { id: 'handed-over', at: NOW, replaces: 'gone' },
        { id: 'revision', at: NOW, reviseOf: 'plan-1' },
        { id: 'adopted', at: NOW, isAdopted: true },
        { id: 'after-adopted', at: NOW + DAY, retryOf: 'adopted', from: 'user' },
        { id: 'detached', at: NOW, from: 'user' },
        { id: 'scribe', at: NOW, role: 'scribe' },
        { id: 'git', at: NOW, role: 'git' },
        { id: 'scout', at: NOW, role: 'scout' },
        { id: 'open', at: NOW, outcome: null },
        { id: 'no-turn', at: NOW, runs: 0 },
        { id: 'odd-provider', at: NOW, provider: 'northwind' },
      ],
    });

    expect(outcomes).toEqual([]);
  });

  it('starts a job at the first agent that ran, never at a start that failed', async () => {
    const outcomes = await outcomesOf({
      jobs: [
        { id: 'a', at: NOW, outcome: 'failed', runs: 0, provider: 'codex', model: 'gpt-5.5' },
        { id: 'b', at: NOW, outcome: 'failed', runs: 0, provider: 'codex', model: 'gpt-5.5' },
        { id: 'b2', at: NOW + 20 * MINUTE, retryOf: 'b' },
      ],
    });

    expect(outcomes).toEqual([sonnetWith({ checkedJobs: 1, firstGreenJobs: 1 })]);
  });

  it('puts a job in the window it finished in', async () => {
    const db = await worldOf({
      jobs: [
        { id: 'old', at: NOW - 40 * DAY },
        { id: 'old-2', at: NOW - DAY, retryOf: 'old', from: 'user' },
        { id: 'recent', at: NOW - 3 * DAY },
        { id: 'edge', at: NOW - 7 * DAY - 10 * MINUTE },
      ],
    });

    expect(await read({ db })).toEqual([sonnetWith({ checkedJobs: 3, firstGreenJobs: 3 })]);
    expect(await read({ db, sinceMs: NOW - 7 * DAY })).toEqual([
      sonnetWith({ checkedJobs: 2, firstGreenJobs: 2 }),
    ]);
  });

  it('goes by when the work ended, not by when a slower helper let the batch close', async () => {
    const db = await worldOf({
      jobs: [
        { id: 'before', at: NOW - 8 * DAY, settledAt: NOW - 6 * DAY },
        { id: 'inside', at: NOW - 3 * DAY, settledAt: NOW - 2 * DAY },
      ],
    });

    expect(await read({ db, sinceMs: NOW - 7 * DAY })).toEqual([
      sonnetWith({ checkedJobs: 1, firstGreenJobs: 1 }),
    ]);
  });

  it('keeps the jobs of a deleted session, after 200 days of cleanups, and never another workspace', async () => {
    const db = await worldOf({
      jobs: [
        { id: 'a', at: NOW, verdict: 'red' },
        { id: 'b', at: NOW },
      ],
    });

    await purgeSessionForDelete({ db, id: AUTO_SEED_SESSION });
    await runDatabaseHygiene({ db, now: NOW + 200 * DAY });

    expect(await read({ db })).toEqual([sonnetWith({ checkedJobs: 2, firstGreenJobs: 1 })]);
    expect(
      await getModelOutcomes({
        db,
        workspaceId: brandId<WorkspaceId>({ value: 'workspace-northwind' }),
        sinceMs: null,
      }),
    ).toEqual([]);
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

    expect(await read({ db })).toEqual([sonnetWith({ checkedJobs: 1, firstGreenJobs: 1 })]);
  });
});
