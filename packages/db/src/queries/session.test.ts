import {
  brandId,
  type IsoDateTime,
  type WorkflowId,
  type WorkflowRunId,
  type MountId,
  type Session,
  type SessionId,
  type SessionProviderPreference,
  type WorkspaceId,
} from '@goodboy/types';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  getSessionById,
  insertSession,
  isSessionDeleted,
  listArchivedSessionsForWorkspace,
  listLiveSessionIds,
  listSessionsForWorkspace,
  purgeSessionForDelete,
  updateSessionAutoRun,
  updateSessionWriteDestination,
} from './session';

const PROVIDER_PREFERENCE = {
  defaultProvider: 'anthropic',
  allowTurnOverride: true,
} satisfies SessionProviderPreference;

const workspaceId = 'workspace-1' as WorkspaceId;
const sessionId = 'session-1' as SessionId;
const otherSessionId = 'session-2' as SessionId;
const NOW = '2026-09-18T00:00:00.000Z' as IsoDateTime;

const countRows = async ({
  db,
  table,
  column,
  value,
}: {
  readonly db: Database;
  readonly table: string;
  readonly column: string;
  readonly value: string;
}): Promise<number> => {
  const rows = await db.select<{ count: number }>(
    `SELECT COUNT(*) AS count FROM ${table} WHERE ${column} = ?`,
    [value],
  );
  return rows[0]?.count ?? 0;
};

describe('purgeSessionForDelete', () => {
  let db: Database;

  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
      [workspaceId, 'Workspace', '/tmp/workspace'],
    );
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
       VALUES (?, ?, 'Delete me', 'idle', 1, 1), (?, ?, 'Keep me', 'idle', 2, 2)`,
      [sessionId, workspaceId, otherSessionId, workspaceId],
    );
    await db.execute(
      `INSERT INTO agents (id, session_id, ordinal, name, status)
       VALUES ('agent-1', ?, 0, 'Agent', 'completed'),
              ('agent-2', ?, 0, 'Other agent', 'completed')`,
      [sessionId, otherSessionId],
    );
    await db.execute(
      `INSERT INTO messages (id, session_id, agent_id, role, content, created_at)
       VALUES ('message-1', ?, 'agent-1', 'user', 'hello', 1),
              ('message-2', ?, 'agent-2', 'user', 'hello', 2)`,
      [sessionId, otherSessionId],
    );
    await db.execute(
      `INSERT INTO turn_events (id, session_id, agent_id, payload, created_at)
       VALUES ('event-1', ?, 'agent-1', '{}', 1),
              ('event-2', ?, 'agent-2', '{}', 2)`,
      [sessionId, otherSessionId],
    );
    await db.execute(
      `INSERT INTO file_versions
         (id, session_id, relative_path, stored_name, size_bytes, content_hash, change_kind, snapshot_source, captured_at)
       VALUES ('file-1', ?, 'a', 'a', 1, 'a', 'modified', 'agent_turn', 1),
              ('file-2', ?, 'b', 'b', 1, 'b', 'modified', 'agent_turn', 2)`,
      [sessionId, otherSessionId],
    );
    await db.execute(
      `INSERT INTO context_slots (session_id, key, value)
       VALUES (?, 'key', 'value'), (?, 'key', 'value')`,
      [sessionId, otherSessionId],
    );
    await db.execute(
      `INSERT INTO context_slot_history (id, session_id, key, value, author, created_at)
       VALUES ('history-1', ?, 'key', 'value', 'user', 1),
              ('history-2', ?, 'key', 'value', 'user', 2)`,
      [sessionId, otherSessionId],
    );
    await db.execute(
      `INSERT INTO workflows (id, workspace_id, name, created_at, updated_at)
       VALUES ('workflow-1', ?, 'Workflow', 1, 1)`,
      [workspaceId],
    );
    await db.execute(
      `INSERT INTO session_workflows
         (workflow_run_id, session_id, workflow_id, ordinal, created_at)
       VALUES ('run-1', ?, 'workflow-1', 0, 1),
              ('run-2', ?, 'workflow-1', 0, 2)`,
      [sessionId, otherSessionId],
    );
    await db.execute(
      `INSERT INTO goal_attachments
         (id, session_id, workflow_run_id, rel_path, kind, file_name, mime_type, created_at)
       VALUES ('attachment-session', ?, NULL, 'a', 'file', 'a', 'text/plain', 1),
              ('attachment-run', NULL, 'run-1', 'b', 'file', 'b', 'text/plain', 1),
              ('attachment-other', ?, NULL, 'c', 'file', 'c', 'text/plain', 2)`,
      [sessionId, otherSessionId],
    );
    await db.execute(
      `INSERT INTO provider_runs (id, session_id, provider, model, status_kind, created_at)
       VALUES ('provider-run-1', ?, 'anthropic', 'model', 'succeeded', 1)`,
      [sessionId],
    );
    await db.execute(
      `INSERT INTO telemetry_records
         (id, run_id, session_id, kind, provider, model, input_tokens, output_tokens, estimated_cost_usd, recorded_at)
       VALUES ('telemetry-1', 'provider-run-1', ?, 'turn', 'anthropic', 'model', 1, 1, 1, 1)`,
      [sessionId],
    );
    await db.execute(
      `INSERT INTO session_worktrees (id, session_id, worktree_path, branch, created_at)
       VALUES ('worktree-1', ?, '/tmp/worktree-1', 'branch', 1)`,
      [sessionId],
    );
    await db.execute(
      `INSERT INTO mount_pr_links
         (id, mount_id, provider, host, repo_slug, pr_number, head_branch, base_branch, url,
          state, snapshot_json, last_observed_at, created_at, updated_at)
       VALUES ('link-1', 'worktree-1', 'github', 'github.com', 'acme/app', 7, 'branch', 'main',
               'https://github.com/acme/app/pull/7', 'merged', '{}', 1, 1, 1)`,
    );
    await db.execute(
      `INSERT INTO mount_operations
         (id, session_id, mount_id, request_id, kind, status, expected_revision, input_json,
          created_at, updated_at)
       VALUES ('operation-1', ?, 'worktree-1', 'req-1', 'unmount', 'succeeded', 0, '{}', 1, 1)`,
      [sessionId],
    );
    await db.execute(
      `INSERT INTO diff_comments (id, session_id, file_path, body, status, created_at)
       VALUES ('comment-1', ?, 'file', 'body', 'open', 1)`,
      [sessionId],
    );
  });

  it('is no longer found by its id, though its row stays', async () => {
    await purgeSessionForDelete({ db, id: sessionId });

    await expect(getSessionById(db, sessionId)).resolves.toBeNull();
    await expect(getSessionById(db, otherSessionId)).resolves.toMatchObject({ goal: 'Keep me' });
  });

  it('reads as deleted only once it is, and a missing row is not a deleted one', async () => {
    await expect(isSessionDeleted({ db, id: sessionId })).resolves.toBe(false);

    await purgeSessionForDelete({ db, id: sessionId });

    await expect(isSessionDeleted({ db, id: sessionId })).resolves.toBe(true);
    await expect(isSessionDeleted({ db, id: otherSessionId })).resolves.toBe(false);
    const missing = brandId<SessionId>({ value: 'session-missing' });
    await expect(isSessionDeleted({ db, id: missing })).resolves.toBe(false);
  });

  it('purges heavy rows, preserves metrics and links, and hides the session', async () => {
    await purgeSessionForDelete({ db, id: sessionId });

    const sessions = await db.select<{ deleted_at: number | null; updated_at: number }>(
      'SELECT deleted_at, updated_at FROM sessions WHERE id = ?',
      [sessionId],
    );
    expect(sessions[0]?.deleted_at).toEqual(expect.any(Number));
    expect(sessions[0]?.updated_at).toBe(1);

    for (const table of ['messages', 'file_versions', 'context_slots', 'context_slot_history']) {
      await expect(countRows({ db, table, column: 'session_id', value: sessionId })).resolves.toBe(
        0,
      );
      await expect(
        countRows({ db, table, column: 'session_id', value: otherSessionId }),
      ).resolves.toBe(1);
    }
    await expect(
      countRows({ db, table: 'turn_events', column: 'agent_id', value: 'agent-1' }),
    ).resolves.toBe(0);
    await expect(
      countRows({ db, table: 'turn_events', column: 'agent_id', value: 'agent-2' }),
    ).resolves.toBe(1);
    await expect(
      countRows({ db, table: 'goal_attachments', column: 'session_id', value: sessionId }),
    ).resolves.toBe(0);
    await expect(
      countRows({ db, table: 'goal_attachments', column: 'workflow_run_id', value: 'run-1' }),
    ).resolves.toBe(0);
    await expect(
      countRows({ db, table: 'goal_attachments', column: 'session_id', value: otherSessionId }),
    ).resolves.toBe(1);

    for (const [table, column, value] of [
      ['agents', 'session_id', sessionId],
      ['telemetry_records', 'session_id', sessionId],
      ['session_workflows', 'session_id', sessionId],
      ['diff_comments', 'session_id', sessionId],
      ['session_worktrees', 'session_id', sessionId],
      ['mount_pr_links', 'mount_id', 'worktree-1'],
      ['mount_operations', 'session_id', sessionId],
    ] as const) {
      await expect(countRows({ db, table, column, value })).resolves.toBe(1);
    }
    await expect(
      countRows({ db, table: 'sessions', column: 'id', value: otherSessionId }),
    ).resolves.toBe(1);
    await expect(listSessionsForWorkspace(db, workspaceId)).resolves.toHaveLength(1);

    await db.execute('UPDATE sessions SET archived_at = 1 WHERE id = ?', [sessionId]);
    await expect(listArchivedSessionsForWorkspace(db, workspaceId)).resolves.toEqual([]);
  });
});

describe('listLiveSessionIds', () => {
  it('lists the sessions of one workspace, archived ones included, and never a deleted one', async () => {
    const db = await makeMigratedTestDatabase();
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1), (?, ?, ?, 1, 1)',
      [workspaceId, 'Workspace', '/tmp/workspace', 'workspace-2', 'Other', '/tmp/other'],
    );
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at, archived_at, deleted_at)
       VALUES ('session-live', ?, 'Live', 'idle', 1, 1, NULL, NULL),
              ('session-archived', ?, 'Archived', 'idle', 1, 1, 5, NULL),
              ('session-deleted', ?, 'Deleted', 'idle', 1, 1, NULL, 6),
              ('session-elsewhere', 'workspace-2', 'Elsewhere', 'idle', 1, 1, NULL, NULL)`,
      [workspaceId, workspaceId, workspaceId],
    );

    const ids = await listLiveSessionIds({ db, workspaceId });

    expect([...ids].sort()).toEqual(['session-archived', 'session-live']);
  });
});

describe('updateSessionWriteDestination', () => {
  let db: Database;

  const destinationOf = async (): Promise<{
    readonly active_mount_id: string | null;
    readonly active_project_id: string | null;
  } | null> => {
    const rows = await db.select<{
      readonly active_mount_id: string | null;
      readonly active_project_id: string | null;
    }>('SELECT active_mount_id, active_project_id FROM sessions WHERE id = ?', [sessionId]);
    return rows[0] ?? null;
  };

  const insertMount = async ({
    id,
    projectId,
    worktreePath,
    isAttached,
    session = sessionId,
  }: {
    readonly id: string;
    readonly projectId: string | null;
    readonly worktreePath: string | null;
    readonly isAttached: boolean;
    readonly session?: SessionId;
  }): Promise<void> => {
    await db.execute(
      `INSERT INTO session_worktrees (id, session_id, project_id, worktree_path, last_worktree_path, branch, parallel_index, mount_name, is_attached, disk_state, revision, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'ak/feat-one', 0, 'api', ?, 'present', 0, 1, 1)`,
      [id, session, projectId, worktreePath, worktreePath, isAttached ? 1 : 0],
    );
  };

  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
      [workspaceId, 'Workspace', '/tmp/workspace'],
    );
    await db.execute(
      `INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
       VALUES ('project-a', ?, 'Api', '/repo/api', 'repo', 1, 1),
              ('project-b', ?, 'Web', '/repo/web', 'repo', 1, 1)`,
      [workspaceId, workspaceId],
    );
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
       VALUES (?, ?, 'Goal', 'idle', 1, 1), (?, ?, 'Other goal', 'idle', 1, 1)`,
      [sessionId, workspaceId, otherSessionId, workspaceId],
    );
  });

  it('moves the mount and its project in one write', async () => {
    await insertMount({
      id: 'mount-a',
      projectId: 'project-a',
      worktreePath: '/repo/api/w1',
      isAttached: true,
    });
    await insertMount({
      id: 'mount-b',
      projectId: 'project-b',
      worktreePath: '/repo/web/w1',
      isAttached: true,
    });
    await expect(
      updateSessionWriteDestination({ db, sessionId, mountId: 'mount-b' as MountId }),
    ).resolves.toBe(true);
    await expect(destinationOf()).resolves.toEqual({
      active_mount_id: 'mount-b',
      active_project_id: 'project-b',
    });
  });

  it('keeps the previous destination when the mount belongs to another session', async () => {
    await insertMount({
      id: 'mount-a',
      projectId: 'project-a',
      worktreePath: '/repo/api/w1',
      isAttached: true,
    });
    await insertMount({
      id: 'mount-elsewhere',
      projectId: 'project-b',
      worktreePath: '/repo/web/w1',
      isAttached: true,
      session: otherSessionId,
    });
    await updateSessionWriteDestination({ db, sessionId, mountId: 'mount-a' as MountId });
    await expect(
      updateSessionWriteDestination({ db, sessionId, mountId: 'mount-elsewhere' as MountId }),
    ).resolves.toBe(false);
    await expect(destinationOf()).resolves.toEqual({
      active_mount_id: 'mount-a',
      active_project_id: 'project-a',
    });
  });

  it('refuses a mount that is detached or has no checkout', async () => {
    await insertMount({
      id: 'mount-detached',
      projectId: 'project-a',
      worktreePath: '/repo/api/w1',
      isAttached: false,
    });
    await insertMount({
      id: 'mount-pathless',
      projectId: 'project-b',
      worktreePath: null,
      isAttached: true,
    });
    await expect(
      updateSessionWriteDestination({ db, sessionId, mountId: 'mount-detached' as MountId }),
    ).resolves.toBe(false);
    await expect(
      updateSessionWriteDestination({ db, sessionId, mountId: 'mount-pathless' as MountId }),
    ).resolves.toBe(false);
    await expect(destinationOf()).resolves.toEqual({
      active_mount_id: null,
      active_project_id: null,
    });
  });

  it('clears both columns together when no mount is selected', async () => {
    await insertMount({
      id: 'mount-a',
      projectId: 'project-a',
      worktreePath: '/repo/api/w1',
      isAttached: true,
    });
    await updateSessionWriteDestination({ db, sessionId, mountId: 'mount-a' as MountId });
    await expect(updateSessionWriteDestination({ db, sessionId, mountId: null })).resolves.toBe(
      true,
    );
    await expect(destinationOf()).resolves.toEqual({
      active_mount_id: null,
      active_project_id: null,
    });
  });

  it('carries a legacy mount without a project across as an unset project', async () => {
    await insertMount({
      id: 'mount-legacy',
      projectId: null,
      worktreePath: '/repo/api/w1',
      isAttached: true,
    });
    await expect(
      updateSessionWriteDestination({ db, sessionId, mountId: 'mount-legacy' as MountId }),
    ).resolves.toBe(true);
    await expect(destinationOf()).resolves.toEqual({
      active_mount_id: 'mount-legacy',
      active_project_id: null,
    });
  });
});

describe('session auto_run', () => {
  let db: Database;

  const autoRunSessionId = 'session-autorun' as SessionId;

  const makeSession = (autoRun: boolean): Session => ({
    id: autoRunSessionId,
    workspaceId,
    goal: 'Free agents, hands free',
    state: { kind: 'idle', lastActivityAt: NOW },
    contextSlots: [],
    providerPreference: PROVIDER_PREFERENCE,
    permissionMode: 'bypassPermissions',
    workflowRuns: [],
    autoRun,
    titleUserEdited: false,
    createdAt: NOW,
    updatedAt: NOW,
  });

  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
      [workspaceId, 'Workspace', '/tmp/workspace'],
    );
  });

  it('round-trips autorun for a session created without a workflow', async () => {
    await insertSession(db, makeSession(true));
    const stored = await getSessionById(db, autoRunSessionId);
    expect(stored?.workflowRuns).toEqual([]);
    expect(stored?.autoRun).toBe(true);
  });

  it('persists a later autorun change', async () => {
    await insertSession(db, makeSession(false));
    await expect(getSessionById(db, autoRunSessionId)).resolves.toMatchObject({ autoRun: false });

    await updateSessionAutoRun(db, autoRunSessionId, true, NOW);
    await expect(getSessionById(db, autoRunSessionId)).resolves.toMatchObject({ autoRun: true });

    await updateSessionAutoRun(db, autoRunSessionId, false, NOW);
    await expect(getSessionById(db, autoRunSessionId)).resolves.toMatchObject({ autoRun: false });
  });
});

describe('insertSession', () => {
  let db: Database;

  const newSessionId = 'session-new' as SessionId;

  const withRun = (workflowId: string): Session => ({
    id: newSessionId,
    workspaceId,
    goal: 'Close the Harborline ledger',
    state: { kind: 'draft' },
    contextSlots: [],
    providerPreference: PROVIDER_PREFERENCE,
    permissionMode: 'bypassPermissions',
    workflowRuns: [
      {
        id: 'run-new' as WorkflowRunId,
        workflowId: workflowId as WorkflowId,
        ordinal: 0,
        currentStep: 0,
        autoRun: false,
        triggerMode: 'immediate',
        executionMode: 'static',
        createdAt: NOW,
      },
    ],
    autoRun: false,
    titleUserEdited: false,
    createdAt: NOW,
    updatedAt: NOW,
  });

  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
      [workspaceId, 'Workspace', '/tmp/workspace'],
    );
    await db.execute(
      "INSERT INTO workflows (id, workspace_id, name, created_at, updated_at) VALUES ('workflow-close', ?, 'Close', 1, 1)",
      [workspaceId],
    );
  });

  it('writes the session and its workflow run together', async () => {
    await insertSession(db, withRun('workflow-close'));

    await expect(
      countRows({ db, table: 'sessions', column: 'id', value: newSessionId }),
    ).resolves.toBe(1);
    await expect(
      countRows({ db, table: 'session_workflows', column: 'session_id', value: newSessionId }),
    ).resolves.toBe(1);
  });

  it('leaves no session row when a workflow run row is rejected', async () => {
    await expect(insertSession(db, withRun('workflow-missing'))).rejects.toThrow();

    await expect(
      countRows({ db, table: 'sessions', column: 'id', value: newSessionId }),
    ).resolves.toBe(0);
    await expect(
      countRows({ db, table: 'session_workflows', column: 'session_id', value: newSessionId }),
    ).resolves.toBe(0);
  });
});

describe('session permission mode on read', () => {
  let db: Database;

  const permissionModeOf = async (): Promise<Session['permissionMode'] | undefined> =>
    (await getSessionById(db, sessionId))?.permissionMode;

  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
      [workspaceId, 'Northwind', '/tmp/northwind'],
    );
  });

  it('reads a stored known mode as written', async () => {
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, permission_mode, created_at, updated_at)
       VALUES (?, ?, 'Reconcile the ledger-core export', 'idle', 'plan', 1, 1)`,
      [sessionId, workspaceId],
    );

    await expect(permissionModeOf()).resolves.toBe('plan');
  });

  it('keeps the schema default when the row names no mode', async () => {
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
       VALUES (?, ?, 'Reconcile the ledger-core export', 'idle', 1, 1)`,
      [sessionId, workspaceId],
    );

    await expect(permissionModeOf()).resolves.toBe('bypassPermissions');
  });

  it('falls back to Ask first when the stored mode is unknown', async () => {
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, permission_mode, created_at, updated_at)
       VALUES (?, ?, 'Reconcile the ledger-core export', 'idle', 'yolo', 1, 1)`,
      [sessionId, workspaceId],
    );

    await expect(permissionModeOf()).resolves.toBe('default');
  });
});
