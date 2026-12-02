import { beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { RETIRED_RUN_MESSAGE, retireOpenWorkflowRuns } from './retire-open-workflow-runs';
import { toWorkflowRun, SESSION_WORKFLOW_COLS, type SessionWorkflowRow } from './session-workflow';

const WORKSPACE = 'workspace-harborline';
const SESSION = 'session-1';
const NOW = 1_800_000_000_000;

type RunSeed = {
  readonly id: string;
  readonly mode: 'static' | 'dynamic';
  readonly outcome?: string;
  readonly discardedAt?: number;
};

type AgentSeed = {
  readonly id: string;
  readonly runId: string | null;
  readonly status: string;
};

describe('retiring open older runs at boot', () => {
  let db: Database;

  const seedRun = async ({ id, mode, outcome, discardedAt }: RunSeed): Promise<void> => {
    await db.execute(
      `INSERT INTO session_workflows
        (session_id, workflow_id, workflow_run_id, ordinal, execution_mode, orchestration_outcome, discarded_at, created_at)
       VALUES (?, 'wf-1', ?, 0, ?, ?, ?, 1)`,
      [SESSION, id, mode, outcome ?? null, discardedAt ?? null],
    );
  };

  const seedAgent = async ({ id, runId, status }: AgentSeed): Promise<void> => {
    await db.execute(
      "INSERT INTO agents (id, session_id, workflow_run_id, ordinal, name, status) VALUES (?, ?, ?, 0, 'implementer', ?)",
      [id, SESSION, runId, status],
    );
  };

  const statusOf = async (id: string): Promise<string | undefined> =>
    (await db.select<{ status: string }>('SELECT status FROM agents WHERE id = ?', [id]))[0]
      ?.status;

  const runOf = async (id: string) => {
    const rows = await db.select<SessionWorkflowRow>(
      `SELECT ${SESSION_WORKFLOW_COLS} FROM session_workflows WHERE workflow_run_id = ?`,
      [id],
    );
    return toWorkflowRun(rows[0]!);
  };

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

  it('closes an open orchestrated run and skips its pending steps', async () => {
    await seedRun({ id: 'run-open', mode: 'dynamic' });
    await seedAgent({ id: 'a-done', runId: 'run-open', status: 'completed' });
    await seedAgent({ id: 'a-pending', runId: 'run-open', status: 'pending' });

    const result = await retireOpenWorkflowRuns({ db, now: NOW });

    expect(result).toEqual({ runsRetired: 1, stepsSkipped: 1 });
    expect(await runOf('run-open')).toMatchObject({
      orchestrationOutcome: 'done',
      orchestrationStop: { kind: 'closed', message: RETIRED_RUN_MESSAGE },
    });
    expect(await statusOf('a-pending')).toBe('skipped');
    expect(await statusOf('a-done')).toBe('completed');
  });

  it('closes an open preset run with a stopped step and keeps that step as it was', async () => {
    await seedRun({ id: 'run-preset', mode: 'static' });
    await seedAgent({ id: 'a-stopped', runId: 'run-preset', status: 'stopped' });
    await seedAgent({ id: 'a-next', runId: 'run-preset', status: 'pending' });

    await retireOpenWorkflowRuns({ db, now: NOW });

    expect((await runOf('run-preset')).orchestrationStop?.kind).toBe('closed');
    expect(await statusOf('a-stopped')).toBe('stopped');
    expect(await statusOf('a-next')).toBe('skipped');
  });

  it('closes a blocked orchestrated run and a preset run with a failed step', async () => {
    await seedRun({ id: 'run-blocked', mode: 'dynamic', outcome: 'blocked' });
    await seedAgent({ id: 'b-1', runId: 'run-blocked', status: 'completed' });
    await seedRun({ id: 'run-failed', mode: 'static' });
    await seedAgent({ id: 'x-1', runId: 'run-failed', status: 'failed' });

    const result = await retireOpenWorkflowRuns({ db, now: NOW });

    expect(result.runsRetired).toBe(2);
    expect((await runOf('run-blocked')).orchestrationStop?.kind).toBe('closed');
    expect((await runOf('run-failed')).orchestrationStop?.kind).toBe('closed');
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
});
