import { describe, expect, it } from 'vitest';
import type { WorkspaceId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { mergeWorkspaces } from './workspace-merge';

const target = 'ws-target' as WorkspaceId;
const source = 'ws-source' as WorkspaceId;
const sourceB = 'ws-source-b' as WorkspaceId;

const NOW = 1755900000000;

const seed = async () => {
  const db = await makeMigratedTestDatabase();
  const ordered = [target, source, sourceB];
  for (const [index, id] of ordered.entries()) {
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [id, id, id, NOW + index, NOW + index],
    );
  }
  await db.execute(
    `INSERT INTO integration_credentials (id, provider, label, account, created_at, updated_at)
     VALUES ('cred-1', 'linear', 'Dev', 'team', ?, ?)`,
    [NOW, NOW],
  );
  return db;
};

type Db = Awaited<ReturnType<typeof seed>>;

const addProject = async ({
  db,
  id,
  workspaceId,
}: {
  readonly db: Db;
  readonly id: string;
  readonly workspaceId: WorkspaceId;
}) => {
  await db.execute(
    `INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'repo', ?, ?)`,
    [id, workspaceId, id, `/tmp/${id}`, NOW, NOW],
  );
};

const addSession = async ({
  db,
  id,
  workspaceId,
}: {
  readonly db: Db;
  readonly id: string;
  readonly workspaceId: WorkspaceId;
}) => {
  await db.execute(
    `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
     VALUES (?, ?, 'goal', 'idle', ?, ?)`,
    [id, workspaceId, NOW, NOW],
  );
};

const addBinding = async ({
  db,
  id,
  workspaceId,
  projectId,
  config,
}: {
  readonly db: Db;
  readonly id: string;
  readonly workspaceId: WorkspaceId;
  readonly projectId: string | null;
  readonly config: string;
}) => {
  await db.execute(
    `INSERT INTO integration_bindings (id, workspace_id, project_id, provider, credential_id, config, created_at, updated_at)
     VALUES (?, ?, ?, 'linear', 'cred-1', ?, ?, ?)`,
    [id, workspaceId, projectId, config, NOW, NOW],
  );
};

type BindingRow = {
  readonly id: string;
  readonly workspace_id: string;
  readonly project_id: string | null;
  readonly provider: string;
  readonly config: string;
};

const bindingsOf = async ({
  db,
  workspaceId,
}: {
  readonly db: Db;
  readonly workspaceId: WorkspaceId;
}) =>
  db.select<BindingRow>(
    'SELECT id, workspace_id, project_id, provider, config FROM integration_bindings WHERE workspace_id = ? ORDER BY provider, project_id',
    [workspaceId],
  );

describe('mergeWorkspaces', () => {
  it('moves projects and sessions to the target and deletes the emptied source', async () => {
    const db = await seed();
    await addProject({ db, id: 'proj-t', workspaceId: target });
    await addProject({ db, id: 'proj-s', workspaceId: source });
    await addSession({ db, id: 'sess-s', workspaceId: source });

    await mergeWorkspaces({ db, sourceWorkspaceIds: [source], targetWorkspaceId: target });

    const projects = await db.select<{ id: string; workspace_id: string }>(
      'SELECT id, workspace_id FROM projects ORDER BY id',
    );
    expect(projects).toEqual([
      { id: 'proj-s', workspace_id: target },
      { id: 'proj-t', workspace_id: target },
    ]);
    const sessions = await db.select<{ id: string; workspace_id: string }>(
      'SELECT id, workspace_id FROM sessions',
    );
    expect(sessions).toEqual([{ id: 'sess-s', workspace_id: target }]);
    const workspaces = await db.select<{ id: string }>('SELECT id FROM workspaces ORDER BY id');
    expect(workspaces).toEqual([{ id: 'ws-source-b' }, { id: 'ws-target' }]);
  });

  it('keeps the source learnings on the target, also those whose session was deleted', async () => {
    const db = await seed();
    await addSession({ db, id: 'sess-s', workspaceId: source });
    const addItem = async (id: string, sessionId: string | null, workspaceId: WorkspaceId) =>
      db.execute(
        `INSERT INTO session_context_items
           (id, session_id, workspace_id, kind, title, text, created_at, updated_at)
         VALUES (?, ?, ?, 'learning', ?, 'text', ?, ?)`,
        [id, sessionId, workspaceId, id, NOW, NOW],
      );
    await addItem('item-live', 'sess-s', source);
    await addItem('item-orphan', null, source);
    await addItem('item-other', null, sourceB);

    await mergeWorkspaces({ db, sourceWorkspaceIds: [source], targetWorkspaceId: target });

    const items = await db.select<{ id: string; session_id: string | null; workspace_id: string }>(
      'SELECT id, session_id, workspace_id FROM session_context_items ORDER BY id',
    );
    expect(items).toEqual([
      { id: 'item-live', session_id: 'sess-s', workspace_id: target },
      { id: 'item-orphan', session_id: null, workspace_id: target },
      { id: 'item-other', session_id: null, workspace_id: sourceB },
    ]);
  });

  it('keeps the turn spans of the source, also those whose session is gone', async () => {
    const db = await seed();
    await addSession({ db, id: 'session-1', workspaceId: source });
    await db.execute(
      `INSERT INTO agent_turn_spans
         (run_id, session_id, workspace_id, step_role, provider, model, started_at, ended_at, end_reason, cost_usd)
       VALUES ('run-1', 'session-1', ?, 'lead', 'anthropic', 'model', ?, ?, 'succeeded', 0.5),
              ('run-2', NULL, ?, 'build', 'anthropic', 'model', ?, ?, 'succeeded', 0.25)`,
      [source, NOW, NOW, source, NOW, NOW],
    );

    await mergeWorkspaces({ db, sourceWorkspaceIds: [source], targetWorkspaceId: target });

    expect(
      await db.select(
        'SELECT run_id, session_id, workspace_id, cost_usd FROM agent_turn_spans ORDER BY run_id',
      ),
    ).toEqual([
      { run_id: 'run-1', session_id: 'session-1', workspace_id: target, cost_usd: 0.5 },
      { run_id: 'run-2', session_id: null, workspace_id: target, cost_usd: 0.25 },
    ]);
  });

  it('carries the source reminders to the target and leaves other workspaces alone', async () => {
    const db = await seed();
    for (const [id, workspaceId] of [
      ['rem-source', source],
      ['rem-other', sourceB],
    ] as const) {
      await db.execute(
        `INSERT INTO reminders (id, workspace_id, text, trigger_kind, due_at, created_at, updated_at)
         VALUES (?, ?, 'Ping Teo about notify-relay', 'time', ?, ?, ?)`,
        [id, workspaceId, NOW, NOW, NOW],
      );
    }

    await mergeWorkspaces({ db, sourceWorkspaceIds: [source], targetWorkspaceId: target });

    expect(
      await db.select<{ id: string; workspace_id: string }>(
        'SELECT id, workspace_id FROM reminders ORDER BY id',
      ),
    ).toEqual([
      { id: 'rem-other', workspace_id: sourceB },
      { id: 'rem-source', workspace_id: target },
    ]);
  });

  it('keeps the mailboxes of a merged workspace showing in the target', async () => {
    const db = await seed();
    await db.execute(
      `INSERT INTO mail_accounts (id, address, host, port, created_at, updated_at)
       VALUES ('box-a', 'robin@harborline.example', 'imap.harborline.example', 993, 1, 1),
              ('box-b', 'robin@northwind.example', 'imap.northwind.example', 993, 2, 2)`,
    );
    await db.execute(
      `INSERT INTO mail_workspace_accounts (id, workspace_id, account_id, created_at, updated_at)
       VALUES ('row-1', ?, 'box-a', 1, 1), ('row-2', ?, 'box-a', 1, 1), ('row-3', ?, 'box-b', 1, 1)`,
      [target, source, source],
    );

    await mergeWorkspaces({ db, sourceWorkspaceIds: [source], targetWorkspaceId: target });

    expect(
      await db.select(
        'SELECT workspace_id, account_id FROM mail_workspace_accounts ORDER BY account_id',
      ),
    ).toEqual([
      { workspace_id: target, account_id: 'box-a' },
      { workspace_id: target, account_id: 'box-b' },
    ]);
  });

  it('carries the starred issues to the target and keeps the target copy on a clash', async () => {
    const db = await seed();
    const addTask = async (externalId: string, workspaceId: WorkspaceId, title: string) =>
      db.execute(
        `INSERT INTO workspace_starred_issues
           (workspace_id, provider, external_id, identifier, container, title, url, state, state_label, starred_at, refreshed_at)
         VALUES (?, 'linear', ?, ?, NULL, ?, ?, 'open', NULL, ?, NULL)`,
        [workspaceId, externalId, externalId, title, `https://linear.example/${externalId}`, NOW],
      );
    await addTask('NW-1', target, 'target copy');
    await addTask('NW-1', source, 'source copy');
    await addTask('NW-2', source, 'only on source');

    await mergeWorkspaces({ db, sourceWorkspaceIds: [source], targetWorkspaceId: target });

    const tasks = await db.select<{ workspace_id: string; external_id: string; title: string }>(
      'SELECT workspace_id, external_id, title FROM workspace_starred_issues ORDER BY external_id',
    );
    expect(tasks).toEqual([
      { workspace_id: target, external_id: 'NW-1', title: 'target copy' },
      { workspace_id: target, external_id: 'NW-2', title: 'only on source' },
    ]);
  });

  it('moves a workspace-level binding when the target lacks that provider', async () => {
    const db = await seed();
    await addProject({ db, id: 'proj-s', workspaceId: source });
    await addBinding({ db, id: 'bind-s', workspaceId: source, projectId: null, config: '{"a":1}' });

    await mergeWorkspaces({ db, sourceWorkspaceIds: [source], targetWorkspaceId: target });

    expect(await bindingsOf({ db, workspaceId: target })).toEqual([
      {
        id: 'bind-s',
        workspace_id: target,
        project_id: null,
        provider: 'linear',
        config: '{"a":1}',
      },
    ]);
  });

  it('converts a conflicting binding into a project override when the source has one project', async () => {
    const db = await seed();
    await addProject({ db, id: 'proj-s', workspaceId: source });
    await addBinding({ db, id: 'bind-t', workspaceId: target, projectId: null, config: '{"a":1}' });
    await addBinding({ db, id: 'bind-s', workspaceId: source, projectId: null, config: '{"a":2}' });

    await mergeWorkspaces({ db, sourceWorkspaceIds: [source], targetWorkspaceId: target });

    expect(await bindingsOf({ db, workspaceId: target })).toEqual([
      {
        id: 'bind-t',
        workspace_id: target,
        project_id: null,
        provider: 'linear',
        config: '{"a":1}',
      },
      {
        id: 'bind-s',
        workspace_id: target,
        project_id: 'proj-s',
        provider: 'linear',
        config: '{"a":2}',
      },
    ]);
  });

  it('fans a differing binding out to every source project when the source has several', async () => {
    const db = await seed();
    await addProject({ db, id: 'proj-s1', workspaceId: source });
    await addProject({ db, id: 'proj-s2', workspaceId: source });
    await addBinding({ db, id: 'bind-t', workspaceId: target, projectId: null, config: '{"a":1}' });
    await addBinding({ db, id: 'bind-s', workspaceId: source, projectId: null, config: '{"a":2}' });

    await mergeWorkspaces({ db, sourceWorkspaceIds: [source], targetWorkspaceId: target });

    const rows = await bindingsOf({ db, workspaceId: target });
    expect(rows.filter((row) => row.project_id === null)).toEqual([
      {
        id: 'bind-t',
        workspace_id: target,
        project_id: null,
        provider: 'linear',
        config: '{"a":1}',
      },
    ]);
    expect(
      rows
        .filter((row) => row.project_id !== null)
        .map((row) => ({ project: row.project_id, config: row.config })),
    ).toEqual([
      { project: 'proj-s1', config: '{"a":2}' },
      { project: 'proj-s2', config: '{"a":2}' },
    ]);
  });

  it('discards a duplicate binding whose config matches the target', async () => {
    const db = await seed();
    await addProject({ db, id: 'proj-s1', workspaceId: source });
    await addProject({ db, id: 'proj-s2', workspaceId: source });
    await addBinding({ db, id: 'bind-t', workspaceId: target, projectId: null, config: '{"a":1}' });
    await addBinding({
      db,
      id: 'bind-s',
      workspaceId: source,
      projectId: null,
      config: '{"a": 1}',
    });

    await mergeWorkspaces({ db, sourceWorkspaceIds: [source], targetWorkspaceId: target });

    expect(await bindingsOf({ db, workspaceId: target })).toEqual([
      {
        id: 'bind-t',
        workspace_id: target,
        project_id: null,
        provider: 'linear',
        config: '{"a":1}',
      },
    ]);
  });

  it('carries project-level source bindings across untouched', async () => {
    const db = await seed();
    await addProject({ db, id: 'proj-s', workspaceId: source });
    await addBinding({
      db,
      id: 'bind-sp',
      workspaceId: source,
      projectId: 'proj-s',
      config: '{"a":3}',
    });

    await mergeWorkspaces({ db, sourceWorkspaceIds: [source], targetWorkspaceId: target });

    expect(await bindingsOf({ db, workspaceId: target })).toEqual([
      {
        id: 'bind-sp',
        workspace_id: target,
        project_id: 'proj-s',
        provider: 'linear',
        config: '{"a":3}',
      },
    ]);
  });

  it('keeps the target profile and values and drops the source profile and values', async () => {
    const db = await seed();
    await db.execute(
      `INSERT INTO workspace_profiles (workspace_id, about_work, updated_at)
       VALUES (?, 'I write code.', ?)`,
      [target, NOW],
    );
    await db.execute(
      `INSERT INTO workspace_profiles (workspace_id, about_work, updated_at)
       VALUES (?, 'I do not write code.', ?)`,
      [source, NOW],
    );
    await db.execute(
      "INSERT INTO workspace_values (workspace_id, key, value, updated_at) VALUES (?, 'terminal.workspaceFolder', 'src', ?)",
      [source, NOW],
    );
    await db.execute(
      "INSERT INTO workspace_values (workspace_id, key, value, updated_at) VALUES (?, 'terminal.workspaceFolder', 'tgt', ?)",
      [target, NOW],
    );

    await mergeWorkspaces({ db, sourceWorkspaceIds: [source], targetWorkspaceId: target });

    const profiles = await db.select<{ workspace_id: string; about_work: string }>(
      'SELECT workspace_id, about_work FROM workspace_profiles',
    );
    expect(profiles).toEqual([{ workspace_id: target, about_work: 'I write code.' }]);
    const values = await db.select<{ workspace_id: string; value: string }>(
      'SELECT workspace_id, value FROM workspace_values',
    );
    expect(values).toEqual([{ workspace_id: target, value: 'tgt' }]);
  });

  it('merges several sources in one call and leaves session events alone', async () => {
    const db = await seed();
    await addProject({ db, id: 'proj-s', workspaceId: source });
    await addProject({ db, id: 'proj-b', workspaceId: sourceB });
    await addSession({ db, id: 'sess-s', workspaceId: source });
    await db.execute(
      `INSERT INTO session_events (id, session_id, kind, payload_json, created_at)
       VALUES ('ev-1', 'sess-s', 'worktree_created', '{}', ?)`,
      [NOW],
    );

    await mergeWorkspaces({
      db,
      sourceWorkspaceIds: [source, sourceB],
      targetWorkspaceId: target,
    });

    const workspaces = await db.select<{ id: string }>('SELECT id FROM workspaces');
    expect(workspaces).toEqual([{ id: 'ws-target' }]);
    const events = await db.select<{ id: string; session_id: string }>(
      'SELECT id, session_id FROM session_events',
    );
    expect(events).toEqual([{ id: 'ev-1', session_id: 'sess-s' }]);
  });

  it('rolls back the whole merge when one source is missing', async () => {
    const db = await seed();
    await addProject({ db, id: 'proj-s', workspaceId: source });

    await expect(
      mergeWorkspaces({
        db,
        sourceWorkspaceIds: [source, 'ws-ghost' as WorkspaceId],
        targetWorkspaceId: target,
      }),
    ).rejects.toThrow(/workspace not found/);

    const projects = await db.select<{ id: string; workspace_id: string }>(
      'SELECT id, workspace_id FROM projects',
    );
    expect(projects).toEqual([{ id: 'proj-s', workspace_id: source }]);
    const workspaces = await db.select<{ id: string }>('SELECT id FROM workspaces ORDER BY id');
    expect(workspaces).toHaveLength(3);
  });

  it('ignores the target itself when passed among the sources', async () => {
    const db = await seed();
    await addProject({ db, id: 'proj-t', workspaceId: target });

    await mergeWorkspaces({
      db,
      sourceWorkspaceIds: [target],
      targetWorkspaceId: target,
    });

    const workspaces = await db.select<{ id: string }>('SELECT id FROM workspaces');
    expect(workspaces).toHaveLength(3);
  });

  it('aborts the whole merge when a binding is edited between the read and the write', async () => {
    const db = await seed();
    await addProject({ db, id: 'proj-s', workspaceId: source });
    await addSession({ db, id: 'sess-s', workspaceId: source });
    await addBinding({ db, id: 'bind-t', workspaceId: target, projectId: null, config: '{"a":1}' });
    await addBinding({ db, id: 'bind-s', workspaceId: source, projectId: null, config: '{"a":2}' });
    const racing: Db = {
      ...db,
      transaction: async (params) => {
        await db.execute(
          `UPDATE integration_bindings SET config = '{"a":3}', updated_at = ? WHERE id = 'bind-s'`,
          [NOW + 1000],
        );
        return db.transaction(params);
      },
    };

    await expect(
      mergeWorkspaces({ db: racing, sourceWorkspaceIds: [source], targetWorkspaceId: target }),
    ).rejects.toThrow('nothing was merged');

    expect(await db.select<{ id: string }>('SELECT id FROM workspaces ORDER BY id')).toHaveLength(
      3,
    );
    expect(
      await db.select(
        'SELECT id, workspace_id FROM projects UNION ALL SELECT id, workspace_id FROM sessions',
      ),
    ).toEqual([
      { id: 'proj-s', workspace_id: source },
      { id: 'sess-s', workspace_id: source },
    ]);
    expect(await bindingsOf({ db, workspaceId: source })).toEqual([
      {
        id: 'bind-s',
        workspace_id: source,
        project_id: null,
        provider: 'linear',
        config: '{"a":3}',
      },
    ]);
  });
});
