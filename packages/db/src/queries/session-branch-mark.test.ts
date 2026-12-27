import { describe, expect, it } from 'vitest';
import { brandId, type SessionId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { listSessionBranchMarks } from './session-branch-mark';

const sessionIdOf = ({ name }: { readonly name: string }): SessionId =>
  brandId<SessionId>({ value: `session-${name}` });

const seeded = async () => {
  const db = await makeMigratedTestDatabase();
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at)
     VALUES ('ws-harborline', 'Harborline', 'harborline', 1, 1)`,
  );
  for (const name of ['two', 'folder', 'plain']) {
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
       VALUES (?, 'ws-harborline', 'Credit once', 'idle', 1, 1)`,
      [`session-${name}`],
    );
  }
  for (const [id, name, branch] of [
    ['mount-1', 'two', 'goodboy/one'],
    ['mount-2', 'two', 'goodboy/two'],
    ['mount-3', 'folder', ''],
  ]) {
    await db.execute(
      'INSERT INTO session_worktrees (id, session_id, branch, created_at) VALUES (?, ?, ?, 1)',
      [id, `session-${name}`, branch],
    );
  }
  for (const [mountId, number, state] of [
    ['mount-1', 41, 'merged'],
    ['mount-2', 42, 'approved'],
  ]) {
    await db.execute(
      `INSERT INTO mount_pr_links
         (id, mount_id, provider, host, repo_slug, pr_number, head_branch, url, state,
          snapshot_json, last_observed_at, created_at, updated_at)
       VALUES (?, ?, 'github', 'github.com', 'harborline/ledger-core', ?, 'goodboy/one',
          'https://github.com/harborline/ledger-core/pull/1', ?, '{}', 1, 1, 1)`,
      [`link-${number}`, mountId, number, state],
    );
  }
  return db;
};

describe('listSessionBranchMarks', () => {
  it('says which sessions have requests, how many are open and which work in a folder', async () => {
    const db = await seeded();

    const marks = await listSessionBranchMarks({
      db,
      sessionIds: ['two', 'folder', 'plain'].map((name) => sessionIdOf({ name })),
    });

    expect([...marks].sort((left, right) => left.sessionId.localeCompare(right.sessionId))).toEqual(
      [
        { sessionId: 'session-folder', requestCount: 0, openRequestCount: 0, hasFolder: true },
        { sessionId: 'session-two', requestCount: 2, openRequestCount: 1, hasFolder: false },
      ],
    );
  });

  it('asks nothing for no session', async () => {
    expect(await listSessionBranchMarks({ db: await seeded(), sessionIds: [] })).toEqual([]);
  });
});
