import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { migrate } from '../migrations/runner';
import { AUTO_SEED_NOW, AUTO_SEED_SESSION, seedAutoSession } from '../test-helpers/auto-seeds';
import { makeTestDatabase } from '../test-helpers/test-db';
import { findProjectByRootPath } from './project';
import { listMountPathOwnership, listWorktreesForSession } from './session-worktree';
import { getSetting } from './settings';

const ROOT = '/Users/rowan/repos/ledger-core';

const PROJECT_PATHS: ReadonlyArray<string> = [
  ROOT,
  '/Users/rowan/repos/Notify-Relay',
  '/Users/rowan/repos/caffè',
  '/Users/rowan/repos/perché'.normalize('NFD'),
  '/Users/rowan/My Repos/payments api/',
  '/home/rowan/repos//payments-api',
  '/private/var/work/cascadia',
  '/w/acme',
];

const MOUNT_PATHS: ReadonlyArray<string> = [
  `${ROOT}/.goodboy/worktrees/ak-refunds-gb-a1b2c3`,
  `${ROOT}//wt/ak-refunds-gb-a1b2c4`,
  '/Users/rowan/repos/caffè/.goodboy/worktrees/ak-totals-gb-a1b2c5',
  '/private/var/work/cascadia/.goodboy/worktrees/ak-totals-gb-a1b2c6',
];

const ASKED_PATHS: ReadonlyArray<string> = [
  ...PROJECT_PATHS,
  `${ROOT}/`,
  '/Users/rowan/repos/notify-relay',
  '/Users/rowan/repos/caffè'.normalize('NFD'),
  '/Users/rowan/My Repos/payments api',
  '/home/rowan/repos/payments-api',
  '/var/work/cascadia',
  'w:/acme',
  '/',
  '',
];

const RULES: ReadonlyArray<readonly [tool: string, args: string | null, decision: string]> = [
  ['Bash', 'git push *', 'deny'],
  ['Read', '//Users/rowan/repos/ledger-core/**', 'allow'],
  ['Read', '//home/rowan/repos/caffè/**', 'allow'],
  ['Edit', null, 'allow'],
];

const TRUSTED = JSON.stringify([{ repoKey: ROOT, digest: 'a1b2c3', isTrusted: true }]);

type DbParams = {
  readonly db: Database;
};

const seed = async ({ db }: DbParams): Promise<void> => {
  await db.exec('PRAGMA synchronous = OFF');
  await migrate(db);
  await seedAutoSession({ db });
  for (const [index, path] of PROJECT_PATHS.entries()) {
    await db.execute(
      `INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
       VALUES (?, 'workspace-harborline', ?, ?, 'repo', ?, ?)`,
      [`project-${index}`, `project ${index}`, path, AUTO_SEED_NOW, AUTO_SEED_NOW],
    );
  }
  for (const [index, path] of MOUNT_PATHS.entries()) {
    await db.execute(
      `INSERT INTO session_worktrees
         (id, session_id, worktree_path, branch, parallel_index, created_at, project_id)
       VALUES (?, ?, ?, ?, ?, ?, 'project-0')`,
      [`mount-${index}`, AUTO_SEED_SESSION, path, `ak/work-${index}`, index + 1, AUTO_SEED_NOW],
    );
  }
  for (const [index, [tool, args, decision]] of RULES.entries()) {
    await db.execute(
      `INSERT INTO permission_rules
         (id, scope, pattern_tool, pattern_args_matcher, decision, created_at, updated_at)
       VALUES (?, 'global', ?, ?, ?, ?, ?)`,
      [`rule-${index}`, tool, args, decision, AUTO_SEED_NOW, AUTO_SEED_NOW],
    );
  }
  await db.execute('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)', [
    'repo_trust.entries',
    TRUSTED,
    AUTO_SEED_NOW,
  ]);
};

const SAVED = {
  projects: 'id, root_path, kind',
  session_worktrees: 'id, worktree_path, last_worktree_path, branch, is_attached, disk_state',
  permission_rules: 'id, pattern_tool, pattern_args_matcher, decision',
} as const;

const TABLES = ['projects', 'session_worktrees', 'permission_rules'] as const;

type RowsParams = DbParams & {
  readonly isWhole: boolean;
};

const rowsOf = async ({ db, isWhole }: RowsParams): Promise<string> => {
  const tables: string[] = [];
  for (const table of TABLES) {
    const columns = isWhole ? '*' : SAVED[table];
    const rows = await db.select(`SELECT ${columns} FROM ${table} ORDER BY id`);
    tables.push(`# ${table}`, ...rows.map((row) => JSON.stringify(row)));
  }
  return tables.join('\n');
};

const readBackOf = async ({ db }: DbParams): Promise<string> => {
  const found: string[] = [];
  for (const rootPath of ASKED_PATHS) {
    const project = await findProjectByRootPath({ db, rootPath });
    found.push(`${JSON.stringify(rootPath)}: ${project?.id ?? 'no project'}`);
  }
  const worktrees = await listWorktreesForSession(db, AUTO_SEED_SESSION);
  const owned = await listMountPathOwnership(db);
  return [
    '# project found by its folder',
    ...found,
    '# worktrees of the session',
    ...worktrees.map((worktree) => JSON.stringify(worktree)),
    '# who owns a folder',
    ...owned.map((entry) => JSON.stringify(entry)),
    '# trust',
    (await getSetting(db, 'repo_trust.entries')) ?? 'none',
  ].join('\n');
};

let folder = '';

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'goodboy-saved-rows-'));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

describe('a database saved on a Mac or on Linux', () => {
  it('opens again with the same rows, folders, rules and trust', async () => {
    const file = join(folder, 'goodboy.sqlite');
    const saved = makeTestDatabase(file);
    await seed({ db: saved });
    const before = await rowsOf({ db: saved, isWhole: true });

    const opened = makeTestDatabase(file);
    const { applied } = await migrate(opened);

    expect(applied).toEqual([]);
    expect(await rowsOf({ db: opened, isWhole: true })).toBe(before);
    const kept = await rowsOf({ db: opened, isWhole: false });
    await expect(`${kept}\n${await readBackOf({ db: opened })}\n`).toMatchFileSnapshot(
      './__snapshots__/mac-and-linux/saved-rows.txt',
    );
  }, 30_000);
});
