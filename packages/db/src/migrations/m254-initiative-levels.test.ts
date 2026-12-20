import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { migrate } from './runner';

type SeedParams = {
  readonly workspaceMode?: string;
  readonly levelValue?: string | null;
  readonly defaultRows?: string | null;
  readonly rules?: string | null;
};

type SessionParams = {
  readonly db: Database;
  readonly id: string;
  readonly mode?: string;
  readonly treeRows?: string | null;
};

type ValueParams = {
  readonly db: Database;
  readonly key: string;
};

const WORKSPACE = 'workspace-harborline';

const seedWorkspace = async ({
  workspaceMode = 'bypassPermissions',
  levelValue = null,
  defaultRows = null,
  rules = null,
}: SeedParams): Promise<Database> => {
  const db = await makeMigratedTestDatabase({ throughVersion: 250 });
  await db.execute(
    'INSERT INTO workspaces (id, name, slug, default_permission_mode, workflow_rules, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, 1)',
    [WORKSPACE, 'Harborline', 'harborline', workspaceMode, rules],
  );
  const values: ReadonlyArray<readonly [string, string | null]> = [
    ['auto.level', levelValue],
    ['auto.permissions', defaultRows],
  ];
  for (const [key, value] of values) {
    if (value !== null) {
      await db.execute(
        'INSERT INTO workspace_values (workspace_id, key, value, updated_at) VALUES (?, ?, ?, 1)',
        [WORKSPACE, key, value],
      );
    }
  }
  return db;
};

const seedSession = async ({
  db,
  id,
  mode = 'bypassPermissions',
  treeRows = null,
}: SessionParams): Promise<void> => {
  await db.execute(
    'INSERT INTO sessions (id, workspace_id, goal, state_kind, permission_mode, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, 1)',
    [id, WORKSPACE, 'ship ledger-core', 'idle', mode],
  );
  if (treeRows === null) {
    return;
  }
  await db.execute(
    'INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?, ?, 0, ?, ?)',
    [`${id}-root`, id, 'Lead', 'pending'],
  );
  await db.execute(
    'INSERT INTO auto_trees (id, root_agent_id, session_id, permissions, hard_deadline_at, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1, 1)',
    [`${id}-tree`, `${id}-root`, id, treeRows],
  );
};

const valueOf = async ({ db, key }: ValueParams): Promise<unknown> => {
  const rows = await db.select<{ readonly value: string }>(
    'SELECT value FROM workspace_values WHERE workspace_id = ? AND key = ?',
    [WORKSPACE, key],
  );
  const raw = rows[0]?.value;
  return raw === undefined ? null : JSON.parse(raw);
};

describe('m254 initiative levels', () => {
  it('turns the shipped default into 3 and lists what now asks', async () => {
    const db = await seedWorkspace({});
    await seedSession({ db, id: 'session-lead', treeRows: '{}' });

    await migrate(db, migrations);

    expect(await valueOf({ db, key: 'auto.level' })).toEqual({
      defaultLevel: 3,
      sessions: { 'session-lead': 3 },
    });
    expect(await valueOf({ db, key: 'auto.levelNotice' })).toEqual({
      level: 3,
      isFourOffered: false,
      stricter: ['dependencies', 'protectedFiles'],
    });
  });

  it('maps every stored stop and tool mode to the level of the table', async () => {
    const db = await seedWorkspace({
      levelValue: JSON.stringify({
        defaultLevel: 'run',
        sessions: { 'session-edits': 'plan', 'session-step': 'step', 'session-bogus': 'later' },
      }),
    });
    await seedSession({ db, id: 'session-edits', mode: 'acceptEdits', treeRows: '{}' });
    await seedSession({ db, id: 'session-step', treeRows: '{}' });
    await seedSession({ db, id: 'session-read-only', mode: 'plan' });
    await seedSession({ db, id: 'session-bogus', treeRows: '{}' });
    await seedSession({ db, id: 'session-plain' });

    await migrate(db, migrations);

    expect(await valueOf({ db, key: 'auto.level' })).toEqual({
      defaultLevel: 3,
      sessions: {
        'session-bogus': 3,
        'session-edits': 2,
        'session-read-only': 1,
        'session-step': 1,
      },
    });
    expect(await valueOf({ db, key: 'auto.levelNotice' })).toEqual({
      level: 3,
      isFourOffered: true,
      stricter: ['approvePlan', 'startWriters', 'dependencies', 'protectedFiles', 'addProject'],
    });
  });

  it('keeps a custom row that asks by taking the highest level that grants nothing new', async () => {
    const db = await seedWorkspace({
      workspaceMode: 'default',
      defaultRows: JSON.stringify({ push: 'ask' }),
    });
    await seedSession({
      db,
      id: 'session-lead',
      treeRows: JSON.stringify({ startReaders: 'ask' }),
    });
    await seedSession({ db, id: 'session-pusher', treeRows: '{}' });

    await migrate(db, migrations);

    expect(await valueOf({ db, key: 'auto.level' })).toEqual({
      defaultLevel: 1,
      sessions: { 'session-lead': 1, 'session-pusher': 2 },
    });
  });

  it('moves the workflow rules and every run copy to numbers', async () => {
    const db = await seedWorkspace({
      rules: JSON.stringify({ autonomy: 'run', spendLimitUsd: 5 }),
    });
    await seedSession({ db, id: 'session-run' });
    await db.execute(
      "INSERT INTO workflows (id, workspace_id, name, description, created_at, updated_at, is_preset) VALUES ('workflow', ?, 'Feature', '', 1, 1, 0)",
      [WORKSPACE],
    );
    for (const [ordinal, autonomy] of ['step', 'plan', 'run'].entries()) {
      await db.execute(
        "INSERT INTO session_workflows (workflow_run_id, session_id, workflow_id, ordinal, rules_snapshot, created_at) VALUES (?, 'session-run', 'workflow', ?, ?, 1)",
        [`run-${autonomy}`, ordinal, JSON.stringify({ autonomy })],
      );
    }

    await migrate(
      db,
      migrations.filter((migration) => migration.version <= 254),
    );

    const workspaces = await db.select<{ readonly workflow_rules: string }>(
      'SELECT workflow_rules FROM workspaces',
    );
    expect(workspaces.map((row) => JSON.parse(row.workflow_rules))).toEqual([
      { autonomy: 3, spendLimitUsd: 5 },
    ]);
    const runs = await db.select<{ readonly rules_snapshot: string }>(
      'SELECT rules_snapshot FROM session_workflows ORDER BY ordinal',
    );
    expect(runs.map((row) => JSON.parse(row.rules_snapshot).autonomy)).toEqual([1, 3, 3]);
    expect(await valueOf({ db, key: 'auto.levelNotice' })).toMatchObject({ isFourOffered: true });
  });
});
