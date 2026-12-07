import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import {
  dropExportedOlderRuns,
  exportOlderRunsOfSession,
  listSessionsWithOlderRuns,
} from '../queries/older-runs-export';
import { foreignKeyViolations, migrateThrough } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { m256DropExportedRuns } from './m256-drop-exported-runs';

const WORKSPACE = 'workspace-harborline';
const EXPORTED = 'session-exported';
const KEPT = 'session-kept';
const NOW = 1_800_000_000_000;

type DatabaseParams = {
  readonly db: Database;
};

type RunParams = DatabaseParams & {
  readonly sessionId: string;
  readonly runId: string;
};

const seedRun = async ({ db, sessionId, runId }: RunParams): Promise<void> => {
  await db.execute(
    `INSERT INTO session_workflows
      (session_id, workflow_id, workflow_run_id, ordinal, execution_mode, orchestration_outcome, goal, created_at)
     VALUES (?, 'wf-1', ?, 0, 'dynamic', 'done', 'Close the quarter', 1)`,
    [sessionId, runId],
  );
  await db.execute(
    'INSERT INTO agents (id, session_id, workflow_run_id, step_id, ordinal, name, status) VALUES (?, ?, ?, ?, 0, ?, ?)',
    [`agent-${runId}`, sessionId, runId, 'step-review', 'ledger-core reviewer', 'failed'],
  );
  await db.execute(
    "INSERT INTO goal_attachments (id, workflow_run_id, rel_path, kind, file_name, mime_type, created_at) VALUES (?, ?, 'attachments/trial-balance.csv', 'file', 'trial-balance.csv', 'text/csv', 1)",
    [`attachment-${runId}`, runId],
  );
  await db.execute(
    "INSERT INTO nudge_events (id, session_id, created_at, kind) VALUES (?, ?, 1, 'next-step')",
    [`nudge-${runId}`, sessionId],
  );
};

const seedWorkspace = async ({ db }: DatabaseParams): Promise<void> => {
  await db.execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
    [WORKSPACE, 'Harborline', 'harborline'],
  );
  for (const id of [EXPORTED, KEPT]) {
    await db.execute(
      "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, 'goal', 'idle', 1, 1)",
      [id, WORKSPACE],
    );
  }
  await db.execute(
    "INSERT INTO workflows (id, workspace_id, name, created_at, updated_at) VALUES ('wf-1', ?, 'Close the books', 1, 1)",
    [WORKSPACE],
  );
  await db.execute(
    "INSERT INTO steps (id, workflow_id, role, ordinal, name) VALUES ('step-review', 'wf-1', 'reviewer', 0, 'Review')",
  );
  await seedRun({ db, sessionId: EXPORTED, runId: 'run-exported' });
  await seedRun({ db, sessionId: KEPT, runId: 'run-kept' });
};

const makeHalfExportedDatabase = async (): Promise<Database> => {
  const db = await makeMigratedTestDatabase({ throughVersion: 253 });
  await seedWorkspace({ db });
  await listSessionsWithOlderRuns({ db, now: NOW });
  await exportOlderRunsOfSession({ db, sessionId: EXPORTED, now: NOW });
  return db;
};

describe('m256 drop the runs of exported sessions', () => {
  it('drops the runs of a session with the done marker and keeps the runs of one without', async () => {
    const db = await makeHalfExportedDatabase();

    const result = await migrateThrough({ db, version: 256 });

    expect(result.applied).toContain(256);
    expect(await db.select('SELECT workflow_run_id, session_id FROM session_workflows')).toEqual([
      { workflow_run_id: 'run-kept', session_id: KEPT },
    ]);
    expect(await foreignKeyViolations(db)).toEqual([]);
  });

  it('keeps the agents, the goal files and the nudge outcomes of the dropped runs', async () => {
    const db = await makeHalfExportedDatabase();

    await migrateThrough({ db, version: 256 });

    expect(
      await db.select('SELECT id, session_id, workflow_run_id FROM agents ORDER BY id'),
    ).toEqual([
      { id: 'agent-run-exported', session_id: EXPORTED, workflow_run_id: null },
      { id: 'agent-run-kept', session_id: KEPT, workflow_run_id: 'run-kept' },
    ]);
    expect(
      await db.select('SELECT id, session_id, workflow_run_id FROM goal_attachments ORDER BY id'),
    ).toEqual([
      { id: 'attachment-run-exported', session_id: EXPORTED, workflow_run_id: null },
      { id: 'attachment-run-kept', session_id: null, workflow_run_id: 'run-kept' },
    ]);
    expect(await db.select('SELECT id FROM nudge_events ORDER BY id')).toEqual([
      { id: 'nudge-run-exported' },
      { id: 'nudge-run-kept' },
    ]);
  });

  it('keeps every run when no session holds the done marker', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 253 });
    await seedWorkspace({ db });
    await listSessionsWithOlderRuns({ db, now: NOW });

    await migrateThrough({ db, version: 256 });

    expect(await db.select('SELECT workflow_run_id FROM session_workflows ORDER BY 1')).toEqual([
      { workflow_run_id: 'run-exported' },
      { workflow_run_id: 'run-kept' },
    ]);
  });

  it('keeps a run created after the cutoff even in a session with the done marker', async () => {
    const db = await makeHalfExportedDatabase();
    await db.execute(
      `INSERT INTO session_workflows (session_id, workflow_id, workflow_run_id, ordinal, created_at)
       VALUES (?, 'wf-1', 'run-late', 1, ?)`,
      [EXPORTED, NOW + 1],
    );

    await migrateThrough({ db, version: 256 });

    expect(await db.select('SELECT workflow_run_id FROM session_workflows ORDER BY 1')).toEqual([
      { workflow_run_id: 'run-kept' },
      { workflow_run_id: 'run-late' },
    ]);
  });

  it('runs again on a copy it already ran on and changes nothing', async () => {
    const db = await makeHalfExportedDatabase();
    await migrateThrough({ db, version: 256 });

    await db.exec(m256DropExportedRuns);

    expect(await db.select('SELECT workflow_run_id FROM session_workflows')).toEqual([
      { workflow_run_id: 'run-kept' },
    ]);
  });

  it('drops the runs of a 0.50 database at the first launch, once the export marks them', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 249 });
    await seedWorkspace({ db });
    const migrated = await migrateThrough({ db, version: 256 });
    expect(migrated.applied).toContain(256);
    expect(await db.select('SELECT workflow_run_id FROM session_workflows ORDER BY 1')).toEqual([
      { workflow_run_id: 'run-exported' },
      { workflow_run_id: 'run-kept' },
    ]);

    await listSessionsWithOlderRuns({ db, now: NOW });
    await exportOlderRunsOfSession({ db, sessionId: EXPORTED, now: NOW });
    await dropExportedOlderRuns({ db });
    await dropExportedOlderRuns({ db });

    expect(await db.select('SELECT workflow_run_id FROM session_workflows')).toEqual([
      { workflow_run_id: 'run-kept' },
    ]);
    expect(await db.select('SELECT id, workflow_run_id, step_id FROM agents ORDER BY id')).toEqual([
      { id: 'agent-run-exported', workflow_run_id: null, step_id: 'step-review' },
      { id: 'agent-run-kept', workflow_run_id: 'run-kept', step_id: 'step-review' },
    ]);
    expect(
      await db.select('SELECT id, session_id, workflow_run_id FROM goal_attachments ORDER BY id'),
    ).toEqual([
      { id: 'attachment-run-exported', session_id: EXPORTED, workflow_run_id: null },
      { id: 'attachment-run-kept', session_id: null, workflow_run_id: 'run-kept' },
    ]);
    expect(await foreignKeyViolations(db)).toEqual([]);
  });

  it('registers the migration at 256', () => {
    expect(migrations.find((candidate) => candidate.version === 256)?.sql).toBe(
      m256DropExportedRuns,
    );
  });
});
