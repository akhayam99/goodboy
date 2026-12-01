import { describe, expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { foreignKeyViolations, migrateThrough } from '../test-helpers/migration-rows';

type AgentBranchRow = {
  readonly id: string;
  readonly mount_id: string | null;
  readonly branch: string | null;
  readonly project_id: string | null;
};

const seed = async () => {
  const db = await makeMigratedTestDatabase({ throughVersion: 248 });
  await db.execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('workspace', 'Harborline', 'harborline', 1, 1)",
  );
  await db.execute(
    "INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at, last_accessed_at) VALUES ('project-ledger', 'workspace', 'ledger-core', '/tmp/ledger-core', 'repo', 1, 1, 1)",
  );
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES ('session-ledger', 'workspace', 'Retry the export', 'idle', 1, 2)",
  );
  await db.execute(
    "INSERT INTO session_worktrees (id, session_id, branch, project_id, created_at) VALUES ('mount-retry', 'session-ledger', 'feat/retry', 'project-ledger', 1)",
  );
  await db.execute(
    "INSERT INTO agents (id, session_id, ordinal, name, status, mount_id) VALUES ('agent-placed', 'session-ledger', 0, 'Retry', 'completed', 'mount-retry')",
  );
  await db.execute(
    "INSERT INTO agents (id, session_id, ordinal, name, status) VALUES ('agent-legacy', 'session-ledger', 1, 'Digest', 'completed')",
  );
  return db;
};

describe('m249 agent branch', () => {
  it('copies the branch and project of a placed agent and leaves an unplaced one empty', async () => {
    const db = await seed();

    const result = await migrateThrough({ db, version: 249 });

    expect(result.applied).toEqual([249]);
    expect(
      await db.select<AgentBranchRow>(
        'SELECT id, mount_id, branch, project_id FROM agents ORDER BY id',
      ),
    ).toEqual([
      { id: 'agent-legacy', mount_id: null, branch: null, project_id: null },
      {
        id: 'agent-placed',
        mount_id: 'mount-retry',
        branch: 'feat/retry',
        project_id: 'project-ledger',
      },
    ]);
    expect(await foreignKeyViolations(db)).toEqual([]);
  });

  it('keeps the branch of an agent after its worktree row is deleted', async () => {
    const db = await seed();
    await migrateThrough({ db, version: 249 });

    await db.execute("DELETE FROM session_worktrees WHERE id = 'mount-retry'");

    expect(
      await db.select<AgentBranchRow>(
        "SELECT id, mount_id, branch, project_id FROM agents WHERE id = 'agent-placed'",
      ),
    ).toEqual([
      { id: 'agent-placed', mount_id: null, branch: 'feat/retry', project_id: 'project-ledger' },
    ]);
  });
});
