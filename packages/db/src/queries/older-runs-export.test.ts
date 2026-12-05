import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { brandId, type SessionId, type WorkflowId } from '@goodboy/types';
import type { Database } from '../client';
import { liveTestRuns, makeMigratedTestDatabase } from '../test-helpers/test-db';
import { listArtifactsForSession } from './artifact';
import {
  OLDER_RUNS_CUTOFF_KEY,
  exportOlderRunsOfSession,
  listSessionsWithOlderRuns,
  olderRunsExportedKey,
} from './older-runs-export';
import { getSetting } from './settings';
import { findActiveWorkflowRunTitle } from './workflow';

const WORKSPACE = 'workspace-harborline';
const SESSION = 'session-1';
const OTHER_SESSION = 'session-2';
const NOW = 1_800_000_000_000;

type RunSeed = {
  readonly id: string;
  readonly sessionId?: string;
  readonly mode?: 'static' | 'dynamic';
  readonly outcome?: string;
  readonly stopKind?: string;
  readonly createdAt?: number;
  readonly error?: string;
  readonly goal?: string;
};

type AgentSeed = {
  readonly id: string;
  readonly runId: string | null;
  readonly status: string;
  readonly sessionId?: string;
  readonly name?: string;
  readonly summary?: string;
  readonly providerRunId?: string;
};

type RunColumns = {
  readonly orchestration_stop_kind: string;
  readonly orchestration_outcome: string | null;
};

const failingTransactions = ({ db }: { readonly db: Database }): Database => ({
  exec: (sql) => db.exec(sql),
  execute: (sql, params) => db.execute(sql, params),
  select: (sql, params) => db.select(sql, params),
  transaction: () => Promise.reject(new Error('database is locked')),
});

describe('saving older runs as notes at boot', () => {
  let db: Database;

  const seedRun = async ({
    id,
    sessionId = SESSION,
    mode = 'dynamic',
    outcome,
    stopKind = 'failure',
    createdAt = 1,
    error,
    goal = 'Close the quarter',
  }: RunSeed): Promise<void> => {
    await db.execute(
      `INSERT INTO session_workflows
        (session_id, workflow_id, workflow_run_id, ordinal, execution_mode, orchestration_outcome, orchestration_stop_kind, orchestration_error, goal, created_at)
       VALUES (?, 'wf-1', ?, (SELECT COUNT(*) FROM session_workflows WHERE session_id = ?), ?, ?, ?, ?, ?, ?)`,
      [sessionId, id, sessionId, mode, outcome ?? null, stopKind, error ?? null, goal, createdAt],
    );
  };

  const seedAgent = async ({
    id,
    runId,
    status,
    sessionId = SESSION,
    name = 'implementer',
    summary,
    providerRunId,
  }: AgentSeed): Promise<void> => {
    await db.execute(
      'INSERT INTO agents (id, session_id, workflow_run_id, ordinal, name, status, output_summary, provider_run_id) VALUES (?, ?, ?, (SELECT COUNT(*) FROM agents WHERE session_id = ?), ?, ?, ?, ?)',
      [id, sessionId, runId, sessionId, name, status, summary ?? null, providerRunId ?? null],
    );
  };

  const statusOf = async (id: string): Promise<string | undefined> =>
    (await db.select<{ status: string }>('SELECT status FROM agents WHERE id = ?', [id]))[0]
      ?.status;

  const runOf = async (id: string): Promise<RunColumns> =>
    (
      await db.select<RunColumns>(
        'SELECT orchestration_stop_kind, orchestration_outcome FROM session_workflows WHERE workflow_run_id = ?',
        [id],
      )
    )[0]!;

  const notesOf = async (sessionId: string) =>
    listArtifactsForSession({ db, sessionId: brandId<SessionId>({ value: sessionId }) });

  const isExported = async (sessionId: string): Promise<boolean> =>
    (await getSetting(db, olderRunsExportedKey({ sessionId }))) !== null;

  const exportSession = async (sessionId: string, now = NOW) => {
    await listSessionsWithOlderRuns({ db, now });
    return exportOlderRunsOfSession({ db, sessionId, now });
  };

  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
      [WORKSPACE, 'Harborline', 'harborline'],
    );
    for (const id of [SESSION, OTHER_SESSION]) {
      await db.execute(
        "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, 'goal', 'idle', 1, 1)",
        [id, WORKSPACE],
      );
    }
    await db.execute(
      "INSERT INTO workflows (id, workspace_id, name, created_at, updated_at) VALUES ('wf-1', ?, 'Close the books', 1, 1)",
      [WORKSPACE],
    );
  });

  afterEach(() => {
    liveTestRuns.clear();
  });

  it('saves each older run as a Markdown note in its session and marks the session done', async () => {
    await seedRun({ id: 'run-a', error: 'The planner could not pick a step' });
    await seedAgent({
      id: 'a-1',
      runId: 'run-a',
      status: 'completed',
      name: 'ledger-core reviewer',
      summary: 'Reconciled the ledger-core balances.',
    });
    await seedRun({ id: 'run-b', mode: 'static', goal: 'Ship notify-relay' });
    await seedAgent({ id: 'b-1', runId: 'run-b', status: 'failed' });

    expect(await listSessionsWithOlderRuns({ db, now: NOW })).toEqual([SESSION]);
    const result = await exportSession(SESSION);

    expect(result).toEqual({ status: 'exported', runs: 2 });
    const notes = await notesOf(SESSION);
    expect(notes).toHaveLength(2);
    expect(notes.map((note) => [note.kind, note.sourceFormat, note.metadata])).toEqual([
      ['report', 'markdown', { reportType: 'older-run' }],
      ['report', 'markdown', { reportType: 'older-run' }],
    ]);
    const first = notes.find((note) => note.title === 'Older run: Close the quarter');
    expect(first?.sourceText).toContain('Workflow: Close the books');
    expect(first?.sourceText).toContain('ledger-core reviewer (completed)');
    expect(first?.sourceText).toContain('Reconciled the ledger-core balances.');
    expect(first?.sourceText).toContain('> The planner could not pick a step');
    expect(await isExported(SESSION)).toBe(true);
    expect(await listSessionsWithOlderRuns({ db, now: NOW + 1 })).toEqual([]);
  });

  it('closes an open older run as done, skips its pending steps and keeps the failed one', async () => {
    await seedRun({ id: 'run-open', mode: 'static' });
    await seedAgent({ id: 'a-failed', runId: 'run-open', status: 'failed' });
    await seedAgent({ id: 'a-pending', runId: 'run-open', status: 'pending' });
    await seedRun({ id: 'run-retired', outcome: 'done', stopKind: 'retired' });
    await seedAgent({ id: 'r-1', runId: 'run-retired', status: 'blocked' });
    await seedRun({ id: 'run-finished', mode: 'static' });
    await seedAgent({ id: 'f-1', runId: 'run-finished', status: 'completed' });

    await exportSession(SESSION);

    expect(await runOf('run-open')).toEqual({
      orchestration_stop_kind: 'closed',
      orchestration_outcome: 'done',
    });
    expect(await runOf('run-retired')).toEqual({
      orchestration_stop_kind: 'closed',
      orchestration_outcome: 'done',
    });
    expect((await runOf('run-finished')).orchestration_stop_kind).toBe('failure');
    expect(await statusOf('a-failed')).toBe('failed');
    expect(await statusOf('a-pending')).toBe('skipped');
    expect(await statusOf('f-1')).toBe('completed');
  });

  it('stops an exported run from holding its workflow as active', async () => {
    await db.execute(
      "INSERT INTO steps (id, workflow_id, ordinal, name) VALUES ('step-1', 'wf-1', 0, 'Review')",
    );
    await seedRun({ id: 'run-open', mode: 'static' });
    await seedAgent({ id: 'a-1', runId: 'run-open', status: 'failed' });
    await db.execute("UPDATE agents SET step_id = 'step-1' WHERE id = 'a-1'");
    const workflowId = brandId<WorkflowId>({ value: 'wf-1' });
    await listSessionsWithOlderRuns({ db, now: NOW });
    expect(await findActiveWorkflowRunTitle({ db, workflowId })).toBe('goal');

    await exportSession(SESSION);

    expect(await findActiveWorkflowRunTitle({ db, workflowId })).toBeNull();
  });

  it('leaves the run as it was when the save fails, and saves it on the next try', async () => {
    await seedRun({ id: 'run-open', mode: 'static' });
    await seedAgent({ id: 'a-failed', runId: 'run-open', status: 'failed' });
    await seedAgent({ id: 'a-pending', runId: 'run-open', status: 'pending' });
    await listSessionsWithOlderRuns({ db, now: NOW });

    await expect(
      exportOlderRunsOfSession({ db: failingTransactions({ db }), sessionId: SESSION, now: NOW }),
    ).rejects.toThrow('database is locked');

    expect(await notesOf(SESSION)).toEqual([]);
    expect(await isExported(SESSION)).toBe(false);
    expect((await runOf('run-open')).orchestration_stop_kind).toBe('failure');
    expect(await statusOf('a-pending')).toBe('pending');
    expect(await listSessionsWithOlderRuns({ db, now: NOW + 1 })).toEqual([SESSION]);

    expect(await exportSession(SESSION, NOW + 2)).toEqual({ status: 'exported', runs: 1 });
    expect(await notesOf(SESSION)).toHaveLength(1);
    expect(await isExported(SESSION)).toBe(true);
  });

  it('resumes per session: a half exported workspace drops only the exported session', async () => {
    await seedRun({ id: 'run-a' });
    await seedAgent({ id: 'a-1', runId: 'run-a', status: 'blocked' });
    await seedRun({ id: 'run-b', sessionId: OTHER_SESSION });
    await seedAgent({ id: 'b-1', runId: 'run-b', status: 'blocked', sessionId: OTHER_SESSION });
    expect(await listSessionsWithOlderRuns({ db, now: NOW })).toEqual([SESSION, OTHER_SESSION]);

    await exportSession(SESSION);
    await expect(
      exportOlderRunsOfSession({
        db: failingTransactions({ db }),
        sessionId: OTHER_SESSION,
        now: NOW,
      }),
    ).rejects.toThrow('database is locked');

    expect(await isExported(SESSION)).toBe(true);
    expect(await isExported(OTHER_SESSION)).toBe(false);
    expect(await notesOf(OTHER_SESSION)).toEqual([]);
    expect(await listSessionsWithOlderRuns({ db, now: NOW + 1 })).toEqual([OTHER_SESSION]);
    expect((await runOf('run-b')).orchestration_stop_kind).toBe('failure');
  });

  it('keeps one note per run when a session is exported again', async () => {
    await seedRun({ id: 'run-a' });
    await seedAgent({ id: 'a-1', runId: 'run-a', status: 'completed' });

    await exportSession(SESSION);
    await db.execute('DELETE FROM settings WHERE key = ?', [
      olderRunsExportedKey({ sessionId: SESSION }),
    ]);
    await exportSession(SESSION, NOW + 5);

    expect(await notesOf(SESSION)).toHaveLength(1);
  });

  it('waits while a step of the session runs a live turn, then saves it on a later boot', async () => {
    await seedRun({ id: 'run-live', mode: 'static' });
    await seedAgent({
      id: 'live-1',
      runId: 'run-live',
      status: 'running',
      providerRunId: 'provider-run-live',
    });
    liveTestRuns.add('provider-run-live');

    expect(await exportSession(SESSION)).toEqual({ status: 'deferred' });
    expect(await notesOf(SESSION)).toEqual([]);
    expect(await isExported(SESSION)).toBe(false);

    liveTestRuns.clear();

    expect(await exportSession(SESSION, NOW + 5)).toEqual({ status: 'exported', runs: 1 });
    expect(await isExported(SESSION)).toBe(true);
  });

  it('waits while a running step has no provider run id yet', async () => {
    await seedRun({ id: 'run-starting', mode: 'static' });
    await seedAgent({ id: 'starting-1', runId: 'run-starting', status: 'running' });

    expect(await exportSession(SESSION)).toEqual({ status: 'deferred' });
    expect(await runOf('run-starting')).toEqual({
      orchestration_stop_kind: 'failure',
      orchestration_outcome: null,
    });
  });

  it('keeps a session with no agent to hold the note unmarked and untouched', async () => {
    await seedRun({ id: 'run-empty' });

    expect(await exportSession(SESSION)).toEqual({ status: 'skipped' });
    expect(await isExported(SESSION)).toBe(false);
    expect(await runOf('run-empty')).toEqual({
      orchestration_stop_kind: 'failure',
      orchestration_outcome: null,
    });
  });

  it('never exports or closes a run created after the first launch', async () => {
    await seedRun({ id: 'run-older', createdAt: NOW - 1000 });
    await seedAgent({ id: 'older-1', runId: 'run-older', status: 'blocked' });
    await listSessionsWithOlderRuns({ db, now: NOW });
    await seedRun({ id: 'run-newer', mode: 'static', createdAt: NOW + 10 });
    await seedAgent({ id: 'newer-1', runId: 'run-newer', status: 'blocked' });
    await seedAgent({ id: 'newer-2', runId: 'run-newer', status: 'pending' });

    await exportSession(SESSION, NOW + 5000);

    expect(await notesOf(SESSION)).toHaveLength(1);
    expect((await runOf('run-newer')).orchestration_stop_kind).toBe('failure');
    expect(await statusOf('newer-2')).toBe('pending');
    expect(await getSetting(db, OLDER_RUNS_CUTOFF_KEY)).toBe(String(NOW));
  });

  it('lists no session when there is no older run', async () => {
    expect(await listSessionsWithOlderRuns({ db, now: NOW })).toEqual([]);
  });
});
