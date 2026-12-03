import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { brandId, type WorkflowRunId } from '@goodboy/types';
import type { Database } from '../client';
import { liveTestRuns, makeMigratedTestDatabase } from '../test-helpers/test-db';
import { clearWorkflowRunStop } from './clear-workflow-run-stop';

const WORKSPACE = 'workspace-northwind';
const SESSION = 'session-northwind';
const RUN_ID = brandId<WorkflowRunId>({ value: 'run-northwind' });

type StopRow = {
  readonly orchestration_stop_kind: string;
  readonly orchestration_error: string | null;
  readonly orchestration_outcome: string | null;
};

type SeedParams = {
  readonly stopKind: string;
};

describe('clearWorkflowRunStop', () => {
  let db: Database;

  const seed = async ({ stopKind }: SeedParams): Promise<void> => {
    await db.execute(
      `INSERT INTO session_workflows
        (session_id, workflow_id, workflow_run_id, ordinal, execution_mode, orchestration_outcome, orchestration_error, orchestration_reason, orchestration_stop_kind, created_at)
       VALUES (?, 'wf-1', ?, 0, 'dynamic', 'done', 'Stopped', 'Finished', ?, 1)`,
      [SESSION, RUN_ID, stopKind],
    );
  };

  const rowOf = async (): Promise<StopRow> =>
    (
      await db.select<StopRow>(
        'SELECT orchestration_stop_kind, orchestration_error, orchestration_outcome FROM session_workflows WHERE workflow_run_id = ?',
        [RUN_ID],
      )
    )[0]!;

  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
      [WORKSPACE, 'Northwind', 'northwind'],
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

  it('lifts a failure stop and the outcome of an open run', async () => {
    await seed({ stopKind: 'failure' });

    const isCleared = await clearWorkflowRunStop({
      db,
      workflowRunId: RUN_ID,
      shouldClearOutcome: true,
      shouldReopenClosed: false,
    });

    expect(isCleared).toBe(true);
    expect(await rowOf()).toEqual({
      orchestration_stop_kind: 'failure',
      orchestration_error: null,
      orchestration_outcome: null,
    });
  });

  it.each(['closed', 'retired'])('leaves a %s run exactly as it was', async (stopKind) => {
    await seed({ stopKind });

    const isCleared = await clearWorkflowRunStop({
      db,
      workflowRunId: RUN_ID,
      shouldClearOutcome: true,
      shouldReopenClosed: false,
    });

    expect(isCleared).toBe(false);
    expect(await rowOf()).toEqual({
      orchestration_stop_kind: stopKind,
      orchestration_error: 'Stopped',
      orchestration_outcome: 'done',
    });
  });

  it('reopens a closed run only when asked, and never a retired one', async () => {
    await seed({ stopKind: 'closed' });

    expect(
      await clearWorkflowRunStop({
        db,
        workflowRunId: RUN_ID,
        shouldClearOutcome: true,
        shouldReopenClosed: true,
      }),
    ).toBe(true);
    expect((await rowOf()).orchestration_stop_kind).toBe('failure');

    await db.execute(
      "UPDATE session_workflows SET orchestration_stop_kind = 'retired' WHERE workflow_run_id = ?",
      [RUN_ID],
    );
    expect(
      await clearWorkflowRunStop({
        db,
        workflowRunId: RUN_ID,
        shouldClearOutcome: true,
        shouldReopenClosed: true,
      }),
    ).toBe(false);
    expect((await rowOf()).orchestration_stop_kind).toBe('retired');
  });

  it('keeps the outcome when only the stop is lifted', async () => {
    await seed({ stopKind: 'preset-change' });

    await clearWorkflowRunStop({
      db,
      workflowRunId: RUN_ID,
      shouldClearOutcome: false,
      shouldReopenClosed: false,
    });

    expect(await rowOf()).toEqual({
      orchestration_stop_kind: 'failure',
      orchestration_error: null,
      orchestration_outcome: 'done',
    });
  });
});
