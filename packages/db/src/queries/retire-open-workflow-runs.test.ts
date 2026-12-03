import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { liveTestRuns, makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  RETIRED_RUNS_CUTOFF_KEY,
  RETIRED_RUN_MESSAGE,
  retireOpenWorkflowRuns,
} from './retire-open-workflow-runs';
import { brandId, type WorkflowId } from '@goodboy/types';
import { getSetting } from './settings';
import { findActiveWorkflowRunTitle } from './workflow';
import { toWorkflowRun, SESSION_WORKFLOW_COLS, type SessionWorkflowRow } from './session-workflow';

const WORKSPACE = 'workspace-harborline';
const SESSION = 'session-1';
const NOW = 1_800_000_000_000;

type RunSeed = {
  readonly id: string;
  readonly mode: 'static' | 'dynamic';
  readonly outcome?: string;
  readonly discardedAt?: number;
  readonly createdAt?: number;
  readonly error?: string;
  readonly reason?: string;
};

type AgentSeed = {
  readonly id: string;
  readonly runId: string | null;
  readonly status: string;
  readonly providerRunId?: string;
};

describe('retiring open older runs at boot', () => {
  let db: Database;

  const seedRun = async ({
    id,
    mode,
    outcome,
    discardedAt,
    createdAt = 1,
    error,
    reason,
  }: RunSeed): Promise<void> => {
    await db.execute(
      `INSERT INTO session_workflows
        (session_id, workflow_id, workflow_run_id, ordinal, execution_mode, orchestration_outcome, orchestration_error, orchestration_reason, discarded_at, created_at)
       VALUES (?, 'wf-1', ?, 0, ?, ?, ?, ?, ?, ?)`,
      [
        SESSION,
        id,
        mode,
        outcome ?? null,
        error ?? null,
        reason ?? '',
        discardedAt ?? null,
        createdAt,
      ],
    );
  };

  const seedAgent = async ({ id, runId, status, providerRunId }: AgentSeed): Promise<void> => {
    await db.execute(
      "INSERT INTO agents (id, session_id, workflow_run_id, ordinal, name, status, provider_run_id) VALUES (?, ?, ?, 0, 'implementer', ?, ?)",
      [id, SESSION, runId, status, providerRunId ?? null],
    );
  };

  const statusOf = async (id: string): Promise<string | undefined> =>
    (await db.select<{ status: string }>('SELECT status FROM agents WHERE id = ?', [id]))[0]
      ?.status;

  const rowOf = async (id: string): Promise<SessionWorkflowRow> =>
    (
      await db.select<SessionWorkflowRow>(
        `SELECT ${SESSION_WORKFLOW_COLS} FROM session_workflows WHERE workflow_run_id = ?`,
        [id],
      )
    )[0]!;

  const runOf = async (id: string) => toWorkflowRun(await rowOf(id));

  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
      [WORKSPACE, 'Harborline', 'harborline'],
    );
    await db.execute(
      "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, 'goal', 'idle', 1, 1)",
      [SESSION, WORKSPACE],
    );
    await db.execute(
      "INSERT INTO workflows (id, workspace_id, name, created_at, updated_at) VALUES ('wf-1', ?, 'Close the books', 1, 1)",
      [WORKSPACE],
    );
  });

  afterEach(() => {
    liveTestRuns.clear();
  });

  it('retires an open orchestrated run and skips its pending steps', async () => {
    await seedRun({ id: 'run-open', mode: 'dynamic' });
    await seedAgent({ id: 'a-done', runId: 'run-open', status: 'completed' });
    await seedAgent({ id: 'a-pending', runId: 'run-open', status: 'pending' });

    const result = await retireOpenWorkflowRuns({ db, now: NOW });

    expect(result).toEqual({ runsRetired: 1, stepsSkipped: 1 });
    expect(await runOf('run-open')).toMatchObject({
      orchestrationOutcome: 'done',
      orchestrationStop: { kind: 'retired', message: RETIRED_RUN_MESSAGE },
    });
    expect(await statusOf('a-pending')).toBe('skipped');
    expect(await statusOf('a-done')).toBe('completed');
  });

  it('reads a retired run as retired, never as one the owner closed', async () => {
    await seedRun({ id: 'run-open', mode: 'dynamic' });
    await seedAgent({ id: 'a-1', runId: 'run-open', status: 'blocked' });

    await retireOpenWorkflowRuns({ db, now: NOW });

    const run = await runOf('run-open');
    expect(run.orchestrationStop?.kind).toBe('retired');
    expect(run.orchestrationStop?.kind).not.toBe('closed');
    expect((await rowOf('run-open')).orchestration_stop_kind).toBe('retired');
  });

  it('stops a retired run from holding its workflow as active', async () => {
    await seedRun({ id: 'run-open', mode: 'dynamic', outcome: 'blocked' });
    await seedAgent({ id: 'a-1', runId: 'run-open', status: 'blocked' });
    const workflowId = brandId<WorkflowId>({ value: 'wf-1' });
    expect(await findActiveWorkflowRunTitle({ db, workflowId })).toBe('goal');

    await retireOpenWorkflowRuns({ db, now: NOW });

    expect(await findActiveWorkflowRunTitle({ db, workflowId })).toBeNull();
  });

  it('keeps the failure text and the blocked reason it found', async () => {
    await seedRun({
      id: 'run-blocked',
      mode: 'dynamic',
      outcome: 'blocked',
      error: 'The planner could not pick a step',
      reason: 'Needs a call on the ledger-core cutover',
    });
    await seedAgent({ id: 'b-1', runId: 'run-blocked', status: 'blocked' });

    await retireOpenWorkflowRuns({ db, now: NOW });

    const row = await rowOf('run-blocked');
    expect(row.orchestration_error).toBe('The planner could not pick a step');
    expect(row.orchestration_reason).toBe('Needs a call on the ledger-core cutover');
    expect(row.orchestration_stop_kind).toBe('retired');
  });

  it('retires an open preset run with a stopped step and keeps that step as it was', async () => {
    await seedRun({ id: 'run-preset', mode: 'static' });
    await seedAgent({ id: 'a-stopped', runId: 'run-preset', status: 'stopped' });
    await seedAgent({ id: 'a-next', runId: 'run-preset', status: 'pending' });

    await retireOpenWorkflowRuns({ db, now: NOW });

    expect((await runOf('run-preset')).orchestrationStop?.kind).toBe('retired');
    expect(await statusOf('a-stopped')).toBe('stopped');
    expect(await statusOf('a-next')).toBe('skipped');
  });

  it('retires a blocked orchestrated run and a preset run with a failed step', async () => {
    await seedRun({ id: 'run-blocked', mode: 'dynamic', outcome: 'blocked' });
    await seedAgent({ id: 'b-1', runId: 'run-blocked', status: 'completed' });
    await seedRun({ id: 'run-failed', mode: 'static' });
    await seedAgent({ id: 'x-1', runId: 'run-failed', status: 'failed' });

    const result = await retireOpenWorkflowRuns({ db, now: NOW });

    expect(result.runsRetired).toBe(2);
    expect((await runOf('run-blocked')).orchestrationStop?.kind).toBe('retired');
    expect((await runOf('run-failed')).orchestrationStop?.kind).toBe('retired');
    expect(await statusOf('x-1')).toBe('failed');
  });

  it('leaves a finished run, a discarded run and a Lead agent alone', async () => {
    await seedRun({ id: 'run-finished', mode: 'static' });
    await seedAgent({ id: 'f-1', runId: 'run-finished', status: 'completed' });
    await seedRun({ id: 'run-orchestrated-done', mode: 'dynamic', outcome: 'done' });
    await seedAgent({ id: 'o-1', runId: 'run-orchestrated-done', status: 'completed' });
    await seedRun({ id: 'run-discarded', mode: 'static', discardedAt: 5 });
    await seedAgent({ id: 'd-1', runId: 'run-discarded', status: 'pending' });
    await seedAgent({ id: 'lead-1', runId: null, status: 'pending' });

    const result = await retireOpenWorkflowRuns({ db, now: NOW });

    expect(result).toEqual({ runsRetired: 0, stepsSkipped: 0 });
    expect((await runOf('run-finished')).orchestrationStop).toBeUndefined();
    expect(await statusOf('d-1')).toBe('pending');
    expect(await statusOf('lead-1')).toBe('pending');
  });

  it('retires a run only once', async () => {
    await seedRun({ id: 'run-open', mode: 'dynamic' });
    await seedAgent({ id: 'a-pending', runId: 'run-open', status: 'pending' });

    await retireOpenWorkflowRuns({ db, now: NOW });
    const second = await retireOpenWorkflowRuns({ db, now: NOW + 1 });

    expect(second).toEqual({ runsRetired: 0, stepsSkipped: 0 });
  });

  it('leaves a run alone while a step of it runs a live turn', async () => {
    await seedRun({ id: 'run-live', mode: 'static' });
    await seedAgent({
      id: 'live-1',
      runId: 'run-live',
      status: 'running',
      providerRunId: 'provider-run-live',
    });
    await seedAgent({ id: 'live-2', runId: 'run-live', status: 'pending' });
    liveTestRuns.add('provider-run-live');

    const result = await retireOpenWorkflowRuns({ db, now: NOW });

    expect(result).toEqual({ runsRetired: 0, stepsSkipped: 0 });
    expect((await runOf('run-live')).orchestrationStop).toBeUndefined();
    expect(await statusOf('live-1')).toBe('running');
    expect(await statusOf('live-2')).toBe('pending');
  });

  it('retires that run on a later boot, once its turn is gone', async () => {
    await seedRun({ id: 'run-live', mode: 'static' });
    await seedAgent({
      id: 'live-1',
      runId: 'run-live',
      status: 'running',
      providerRunId: 'provider-run-live',
    });
    liveTestRuns.add('provider-run-live');
    await retireOpenWorkflowRuns({ db, now: NOW });
    liveTestRuns.clear();

    const later = await retireOpenWorkflowRuns({ db, now: NOW + 5 });

    expect(later.runsRetired).toBe(1);
    expect((await runOf('run-live')).orchestrationStop?.kind).toBe('retired');
  });

  it('retires a run whose running step has no live turn', async () => {
    await seedRun({ id: 'run-ghost', mode: 'static' });
    await seedAgent({
      id: 'ghost-1',
      runId: 'run-ghost',
      status: 'running',
      providerRunId: 'provider-run-gone',
    });

    const result = await retireOpenWorkflowRuns({ db, now: NOW });

    expect(result.runsRetired).toBe(1);
  });

  it('leaves a run alone while a running step has no provider run id yet', async () => {
    await seedRun({ id: 'run-starting', mode: 'static' });
    await seedAgent({ id: 'starting-1', runId: 'run-starting', status: 'running' });
    await seedAgent({ id: 'starting-2', runId: 'run-starting', status: 'pending' });

    const result = await retireOpenWorkflowRuns({ db, now: NOW });

    expect(result).toEqual({ runsRetired: 0, stepsSkipped: 0 });
    expect((await runOf('run-starting')).orchestrationStop).toBeUndefined();
    expect(await statusOf('starting-1')).toBe('running');
    expect(await statusOf('starting-2')).toBe('pending');
  });

  it('retires that run on a later boot, once the step has settled', async () => {
    await seedRun({ id: 'run-starting', mode: 'static' });
    await seedAgent({ id: 'starting-1', runId: 'run-starting', status: 'running' });
    await retireOpenWorkflowRuns({ db, now: NOW });
    await db.execute("UPDATE agents SET status = 'failed' WHERE id = 'starting-1'");

    const later = await retireOpenWorkflowRuns({ db, now: NOW + 5 });

    expect(later.runsRetired).toBe(1);
    expect((await runOf('run-starting')).orchestrationStop?.kind).toBe('retired');
  });

  it('never touches a run created after the first sweep', async () => {
    await seedRun({ id: 'run-older', mode: 'dynamic', createdAt: NOW - 1000 });
    await seedAgent({ id: 'older-1', runId: 'run-older', status: 'blocked' });
    await retireOpenWorkflowRuns({ db, now: NOW });
    await seedRun({ id: 'run-newer', mode: 'dynamic', createdAt: NOW + 10 });
    await seedAgent({ id: 'newer-1', runId: 'run-newer', status: 'blocked' });
    await seedAgent({ id: 'newer-2', runId: 'run-newer', status: 'pending' });

    const second = await retireOpenWorkflowRuns({ db, now: NOW + 5000 });

    expect(second).toEqual({ runsRetired: 0, stepsSkipped: 0 });
    expect((await runOf('run-newer')).orchestrationStop).toBeUndefined();
    expect(await statusOf('newer-2')).toBe('pending');
  });

  it('stores the cutoff once and keeps the first one', async () => {
    await retireOpenWorkflowRuns({ db, now: NOW });
    await retireOpenWorkflowRuns({ db, now: NOW + 9000 });

    expect(await getSetting(db, RETIRED_RUNS_CUTOFF_KEY)).toBe(String(NOW));
  });

  it('leaves every row and the cutoff as they were when the sweep fails', async () => {
    await seedRun({ id: 'run-open', mode: 'dynamic', error: 'It stopped' });
    await seedAgent({ id: 'a-blocked', runId: 'run-open', status: 'blocked' });
    await seedAgent({ id: 'a-pending', runId: 'run-open', status: 'pending' });
    await db.execute(
      `CREATE TRIGGER refuse_skip BEFORE UPDATE OF status ON agents
       WHEN NEW.status = 'skipped'
       BEGIN SELECT RAISE(ABORT, 'refused'); END`,
    );

    await expect(retireOpenWorkflowRuns({ db, now: NOW })).rejects.toThrow();

    const row = await rowOf('run-open');
    expect(row.orchestration_stop_kind).toBe('failure');
    expect(row.orchestration_error).toBe('It stopped');
    expect(await statusOf('a-pending')).toBe('pending');
    expect(await getSetting(db, RETIRED_RUNS_CUTOFF_KEY)).toBeNull();
  });
});
