import { describe, expect, it } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  WORK_SEED_OTHER_WORKSPACE,
  WORK_SEED_WORKSPACE,
  seedWorkWorld,
  type WorkSeedSession,
} from '../test-helpers/auto-work-seeds';
import { listAutoWorkTreesOfWorkspace } from './auto-work-trees';

const workspace = brandId<WorkspaceId>({ value: WORK_SEED_WORKSPACE });

const SESSIONS: ReadonlyArray<WorkSeedSession> = [
  {
    id: 'session-ledger-core',
    workspaceId: WORK_SEED_WORKSPACE,
    goal: 'ship ledger-core',
    mounts: [
      { id: 'mount-a', branch: 'hl/idempotency' },
      { id: 'mount-b', branch: 'hl/retries' },
    ],
    treeId: 'tree-a',
    rootAgentId: 'agent-root-a',
    primaryMountId: 'mount-a',
    delegatedMountIds: ['mount-a', 'mount-b'],
  },
  {
    id: 'session-payments-api',
    workspaceId: WORK_SEED_WORKSPACE,
    goal: 'harden payments-api',
    mounts: [{ id: 'mount-c', branch: 'main' }],
    treeId: 'tree-b',
    rootAgentId: 'agent-root-b',
    primaryMountId: 'mount-c',
    delegatedMountIds: [],
  },
  {
    id: 'session-notify-relay',
    workspaceId: WORK_SEED_WORKSPACE,
    goal: 'fix notify-relay',
    mounts: [{ id: 'mount-d', branch: 'hl/digest' }],
    treeId: 'tree-c',
    rootAgentId: 'agent-root-c',
    primaryMountId: 'mount-d',
    delegatedMountIds: [],
  },
  {
    id: 'session-acme',
    workspaceId: WORK_SEED_OTHER_WORKSPACE,
    goal: 'acme work',
    mounts: [{ id: 'mount-e', branch: 'main' }],
    treeId: 'tree-d',
    rootAgentId: 'agent-root-d',
    primaryMountId: 'mount-e',
    delegatedMountIds: [],
  },
];

const world = async () => {
  const db = await makeMigratedTestDatabase();
  await seedWorkWorld({ db, sessions: SESSIONS });
  return db;
};

describe('listAutoWorkTreesOfWorkspace', () => {
  it('reads the Leads of three sessions and leaves out another workspace', async () => {
    const db = await world();

    const trees = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });

    expect(trees.map((tree) => tree.treeId)).toEqual(['tree-a', 'tree-b', 'tree-c']);
    expect(trees.map((tree) => tree.sessionGoal)).toEqual([
      'ship ledger-core',
      'harden payments-api',
      'fix notify-relay',
    ]);
  });

  it('lists a Lead on two branches once, with each branch once', async () => {
    const db = await world();

    const trees = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });

    expect(trees[0]?.branches).toEqual(['hl/idempotency', 'hl/retries']);
    expect(trees[1]?.branches).toEqual([]);
  });

  it('reads the branches a Lead worked on, never its primary mount', async () => {
    const db = await world();
    await db.execute('UPDATE auto_trees SET primary_mount_id = NULL');

    const trees = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });

    expect(trees[0]?.branches).toEqual(['hl/idempotency', 'hl/retries']);
    expect(trees[1]?.branches).toEqual([]);
    expect(trees[2]?.branches).toEqual([]);
  });

  it('keeps the branches of an earlier generation on a Lead of a second generation', async () => {
    const db = await world();
    await db.execute("UPDATE auto_trees SET generation = 2 WHERE id = 'tree-a'");

    const trees = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });

    expect(trees[0]?.branches).toEqual(['hl/idempotency', 'hl/retries']);
  });

  it('adds the branch the Lead itself recorded and lists a branch once', async () => {
    const db = await world();
    await db.execute("UPDATE agents SET mount_id = 'mount-c' WHERE id = 'agent-root-b'");
    await db.execute("UPDATE agents SET mount_id = 'mount-a' WHERE id = 'agent-root-a'");

    const trees = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });

    expect(trees[0]?.branches).toEqual(['hl/idempotency', 'hl/retries']);
    expect(trees[0]?.places).toHaveLength(2);
    expect(trees[1]?.branches).toEqual(['main']);
  });

  it('lists the branches by first use, the Lead own branch first, then delegations by creation', async () => {
    const db = await world();
    await db.execute(
      "UPDATE auto_delegations SET created_at = created_at - 5 WHERE id = 'delegation-session-ledger-core-mount-b'",
    );

    const delegated = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });
    expect(delegated[0]?.branches).toEqual(['hl/retries', 'hl/idempotency']);

    await db.execute("UPDATE agents SET mount_id = 'mount-a' WHERE id = 'agent-root-a'");
    const own = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });
    expect(own[0]?.branches).toEqual(['hl/idempotency', 'hl/retries']);
    expect(own[0]?.places.map((place) => place.branch)).toEqual(['hl/idempotency', 'hl/retries']);
  });

  it('takes the project of the first branch used', async () => {
    const db = await world();
    for (const [id, name] of [
      ['project-ledger-core', 'ledger-core'],
      ['project-notify-relay', 'notify-relay'],
    ]) {
      await db.execute(
        'INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, 1)',
        [id, WORK_SEED_WORKSPACE, name, `/repos/${name}`, 'repo'],
      );
    }
    await db.execute(
      "UPDATE session_worktrees SET project_id = 'project-ledger-core' WHERE id = 'mount-a'",
    );
    await db.execute(
      "UPDATE session_worktrees SET project_id = 'project-notify-relay' WHERE id = 'mount-b'",
    );
    await db.execute("UPDATE agents SET mount_id = 'mount-b' WHERE id = 'agent-root-a'");

    const trees = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });

    expect(trees[0]?.projectId).toBe('project-notify-relay');
    expect(trees[0]?.projectIds).toEqual(['project-notify-relay', 'project-ledger-core']);
  });

  it('lists the projects of the primary branch and of every live delegation', async () => {
    const db = await world();
    for (const [id, name] of [
      ['project-ledger-core', 'ledger-core'],
      ['project-notify-relay', 'notify-relay'],
    ]) {
      await db.execute(
        'INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, 1)',
        [id, WORK_SEED_WORKSPACE, name, `/repos/${name}`, 'repo'],
      );
    }
    await db.execute('UPDATE session_worktrees SET project_id = ? WHERE id = ?', [
      'project-ledger-core',
      'mount-a',
    ]);
    await db.execute('UPDATE session_worktrees SET project_id = ? WHERE id = ?', [
      'project-notify-relay',
      'mount-b',
    ]);

    const trees = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });

    expect(trees[0]?.projectIds).toEqual(['project-ledger-core', 'project-notify-relay']);
    expect(trees[1]?.projectIds).toEqual([]);
    expect(trees[0]?.places).toEqual([
      { projectId: 'project-ledger-core', branch: 'hl/idempotency' },
      { projectId: 'project-notify-relay', branch: 'hl/retries' },
    ]);
  });

  it('orders a branch by its own first use, not by the lowest slot of a later delegation', async () => {
    const db = await world();
    await db.execute(
      "UPDATE auto_delegations SET created_at = 100, slot = 5 WHERE id = 'delegation-session-ledger-core-mount-a'",
    );
    await db.execute(
      "UPDATE auto_delegations SET created_at = 100, slot = 3 WHERE id = 'delegation-session-ledger-core-mount-b'",
    );
    await db.execute(
      `INSERT INTO auto_delegations (id, tree_id, generation, request_id, request_hash, batch_id, slot, child_agent_id, first_attempt_id, role, request_json, target_json, routing_json, state, deadline_at, created_at)
       SELECT 'delegation-later', tree_id, generation, 'request-later', 'hash-later', batch_id, 0, 'agent-later', 'attempt-later', role, request_json, target_json, routing_json, state, deadline_at, 200
       FROM auto_delegations WHERE id = 'delegation-session-ledger-core-mount-a'`,
    );

    const trees = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });

    expect(trees[0]?.branches).toEqual(['hl/retries', 'hl/idempotency']);
  });

  it('keeps the branch the Lead recorded after its worktree is forgotten', async () => {
    const db = await world();
    await db.execute(
      "UPDATE agents SET mount_id = NULL, branch = 'hl/forgotten', project_id = 'project-ledger-core' WHERE id = 'agent-root-c'",
    );

    const trees = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });

    expect(trees[2]?.branches).toEqual(['hl/forgotten']);
    expect(trees[2]?.places).toEqual([
      { projectId: 'project-ledger-core', branch: 'hl/forgotten' },
    ]);
  });

  it('leaves out a deleted or archived session', async () => {
    const db = await world();
    await db.execute("UPDATE sessions SET deleted_at = 1 WHERE id = 'session-payments-api'");
    await db.execute("UPDATE sessions SET archived_at = 1 WHERE id = 'session-notify-relay'");

    const trees = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });

    expect(trees.map((tree) => tree.treeId)).toEqual(['tree-a']);
  });

  it('keeps the branch a delegation recorded after its worktree is forgotten or moves', async () => {
    const db = await world();
    await db.execute(
      `UPDATE auto_delegations SET target_json = json_object('mountId', 'mount-a', 'branch', 'hl/idempotency', 'projectId', NULL)
        WHERE id = 'delegation-session-ledger-core-mount-a'`,
    );
    await db.execute(
      `UPDATE auto_delegations SET target_json = json_object('mountId', 'mount-b', 'branch', 'hl/retries', 'projectId', NULL)
        WHERE id = 'delegation-session-ledger-core-mount-b'`,
    );
    await db.execute("DELETE FROM session_worktrees WHERE id = 'mount-a'");
    await db.execute("UPDATE session_worktrees SET branch = 'hl/renamed' WHERE id = 'mount-b'");

    const trees = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });

    expect(trees[0]?.branches).toEqual(['hl/idempotency', 'hl/retries']);
  });

  it('reads the branch of the child agent when a delegation only has a mount id', async () => {
    const db = await world();
    await db.execute(
      "UPDATE agents SET branch = 'hl/idempotency' WHERE id = 'agent-session-ledger-core-mount-a'",
    );
    await db.execute("DELETE FROM session_worktrees WHERE id = 'mount-a'");

    const trees = await listAutoWorkTreesOfWorkspace({ db, workspaceId: workspace });

    expect(trees[0]?.branches).toEqual(['hl/idempotency', 'hl/retries']);
  });
});
