import { describe, expect, it } from 'vitest';
import type { IsoDateTime, MountId, SessionId, WorkspaceId } from '@goodboy/types';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { deleteSession } from './session';
import {
  deleteSessionMount,
  deleteWorktreesForSession,
  detachSessionMounts,
  insertSessionWorktree,
  listMountPathOwnership,
  listSessionMounts,
  listWorktreesForSession,
  updateSessionMountBranch,
  updateSessionMountLifecycle,
  updateSessionWorktreeRepoSlug,
} from './session-worktree';
import { UniqueViolationError } from '../shared/errors';

const workspaceId = 'w1' as WorkspaceId;
const sessionId = 's1' as SessionId;
const otherSessionId = 's2' as SessionId;

const seed = async (): Promise<Database> => {
  const db = await makeMigratedTestDatabase();
  const now = Date.now();
  await db.execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [workspaceId, 'ws', '/tmp/ws', now, now],
  );
  for (const id of [sessionId, otherSessionId]) {
    await db.execute(
      'INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, workspaceId, 'goal', 'idle', now, now],
    );
  }
  return db;
};

describe('updateSessionWorktreeRepoSlug', () => {
  it('stamps only the addressed mount of a multi-project session', async () => {
    const db = await seed();
    await insertSessionWorktree(db, {
      id: 'wt-api',
      sessionId,
      worktreePath: '/tmp/wt/api',
      branch: 'ak/shared',
      parallelIndex: 0,
      createdAt: Date.now(),
    });
    await insertSessionWorktree(db, {
      id: 'wt-web',
      sessionId,
      worktreePath: '/tmp/wt/web',
      branch: 'ak/shared',
      parallelIndex: 1,
      createdAt: Date.now(),
    });

    await updateSessionWorktreeRepoSlug({
      db,
      sessionId,
      worktreePath: '/tmp/wt/api',
      repoSlug: 'acme/api',
    });

    const rows = await listWorktreesForSession(db, sessionId);
    expect(rows.find((row) => row.id === 'wt-api')?.repoSlug).toBe('acme/api');
    expect(rows.find((row) => row.id === 'wt-web')?.repoSlug).toBeUndefined();
  });

  it('stamps nothing when the addressed path belongs to another session', async () => {
    const db = await seed();
    await insertSessionWorktree(db, {
      id: 'wt-mine',
      sessionId,
      worktreePath: '/tmp/wt/mine',
      branch: 'ak/mine',
      parallelIndex: 0,
      createdAt: Date.now(),
    });
    await insertSessionWorktree(db, {
      id: 'wt-theirs',
      sessionId: otherSessionId,
      worktreePath: '/tmp/wt/theirs',
      branch: 'ak/theirs',
      parallelIndex: 0,
      createdAt: Date.now(),
    });

    await updateSessionWorktreeRepoSlug({
      db,
      sessionId,
      worktreePath: '/tmp/wt/theirs',
      repoSlug: 'acme/theirs',
    });

    const theirs = await listWorktreesForSession(db, otherSessionId);
    const mine = await listWorktreesForSession(db, sessionId);
    expect(theirs[0]?.repoSlug).toBeUndefined();
    expect(mine[0]?.repoSlug).toBeUndefined();
  });
});

describe('insertSessionWorktree', () => {
  it('round-trips a repo slug and leaves an unstamped mount undefined', async () => {
    const db = await seed();
    await insertSessionWorktree(db, {
      id: 'wt-stamped',
      sessionId,
      worktreePath: '/tmp/wt/stamped',
      branch: 'ak/stamped',
      parallelIndex: 0,
      repoSlug: 'acme/stamped',
      createdAt: Date.now(),
    });
    await insertSessionWorktree(db, {
      id: 'wt-bare',
      sessionId,
      worktreePath: '/tmp/wt/bare',
      branch: 'ak/bare',
      parallelIndex: 1,
      createdAt: Date.now(),
    });

    const rows = await listWorktreesForSession(db, sessionId);
    expect(rows.find((row) => row.id === 'wt-stamped')?.repoSlug).toBe('acme/stamped');
    expect(rows.find((row) => row.id === 'wt-bare')?.repoSlug).toBeUndefined();
  });
});

describe('updateSessionMountBranch', () => {
  it('updates only the mount addressed by session, id, and revision', async () => {
    const db = await seed();
    await insertSessionWorktree(db, {
      id: 'mount-one',
      sessionId,
      worktreePath: '/tmp/wt/one',
      branch: 'old-one',
      parallelIndex: 0,
      createdAt: Date.now(),
    });
    await insertSessionWorktree(db, {
      id: 'mount-two',
      sessionId,
      worktreePath: '/tmp/wt/two',
      branch: 'old-two',
      parallelIndex: 1,
      createdAt: Date.now(),
    });

    const updated = await updateSessionMountBranch({
      db,
      sessionId,
      mountId: 'mount-one' as MountId,
      branch: 'new-one',
      expectedRevision: 0,
      updatedAt: new Date().toISOString() as IsoDateTime,
    });
    const stale = await updateSessionMountBranch({
      db,
      sessionId,
      mountId: 'mount-one' as MountId,
      branch: 'stale',
      expectedRevision: 0,
      updatedAt: new Date().toISOString() as IsoDateTime,
    });
    const mounts = await listSessionMounts({ db, sessionId });

    expect(updated).toBe(true);
    expect(stale).toBe(false);
    expect(mounts.map((mount) => [mount.id, mount.branch, mount.revision])).toEqual([
      ['mount-one', 'new-one', 1],
      ['mount-two', 'old-two', 0],
    ]);
  });
});

describe('updateSessionMountBranch origin', () => {
  it('records how the new branch came to be and keeps the origin when none is given', async () => {
    const db = await seed();
    await insertSessionWorktree(db, {
      id: 'mount-origin',
      sessionId,
      worktreePath: '/tmp/wt/origin',
      branch: 'ak/own',
      parallelIndex: 0,
      createdAt: Date.now(),
    });
    await db.execute("UPDATE session_worktrees SET branch_origin = 'created' WHERE id = ?", [
      'mount-origin',
    ]);
    const mountId = 'mount-origin' as MountId;

    await updateSessionMountBranch({
      db,
      sessionId,
      mountId,
      branch: 'ak/next',
      expectedRevision: 0,
      updatedAt: new Date().toISOString() as IsoDateTime,
    });
    const kept = (await listSessionMounts({ db, sessionId }))[0];
    await updateSessionMountBranch({
      db,
      sessionId,
      mountId,
      branch: 'grw-1348-cta-for-the-slot',
      branchOrigin: 'adopted',
      expectedRevision: 1,
      updatedAt: new Date().toISOString() as IsoDateTime,
    });
    const adopted = (await listSessionMounts({ db, sessionId }))[0];

    expect(kept?.branchOrigin).toBe('created');
    expect(adopted?.branchOrigin).toBe('adopted');
    expect(adopted?.branch).toBe('grw-1348-cta-for-the-slot');
  });
});

describe('deleteWorktreesForSession', () => {
  it('releases physical paths without deleting logical mount history', async () => {
    const db = await seed();
    await insertSessionWorktree(db, {
      id: 'mount',
      sessionId,
      worktreePath: '/tmp/wt/mount',
      branch: 'feature',
      parallelIndex: 0,
      createdAt: Date.now(),
    });
    await db.execute('UPDATE sessions SET active_mount_id = ? WHERE id = ?', ['mount', sessionId]);

    await deleteWorktreesForSession(db, sessionId);

    const mounts = await listSessionMounts({ db, sessionId });
    const sessions = await db.select<{ readonly active_mount_id: string | null }>(
      'SELECT active_mount_id FROM sessions WHERE id = ?',
      [sessionId],
    );
    expect(await listWorktreesForSession(db, sessionId)).toEqual([]);
    expect(mounts[0]).toMatchObject({
      id: 'mount',
      worktreePath: null,
      lastWorktreePath: '/tmp/wt/mount',
      isAttached: false,
      diskState: 'removed',
    });
    expect(sessions[0]?.active_mount_id).toBeNull();
  });
});

describe('deleteSessionMount', () => {
  const seedTwoMounts = async (): Promise<Database> => {
    const db = await seed();
    for (const [id, index] of [
      ['mount-one', 0],
      ['mount-two', 1],
    ] as ReadonlyArray<readonly [string, number]>) {
      await insertSessionWorktree(db, {
        id,
        sessionId,
        worktreePath: `/tmp/wt/${id}`,
        branch: `feature/${id}`,
        parallelIndex: index,
        createdAt: Date.now(),
      });
    }
    return db;
  };

  const destinationOf = async (
    db: Database,
  ): Promise<{ readonly mountId: string | null; readonly projectId: string | null }> => {
    const rows = await db.select<{
      readonly active_mount_id: string | null;
      readonly active_project_id: string | null;
    }>('SELECT active_mount_id, active_project_id FROM sessions WHERE id = ?', [sessionId]);
    return {
      mountId: rows[0]?.active_mount_id ?? null,
      projectId: rows[0]?.active_project_id ?? null,
    };
  };

  const chooseDestination = async (db: Database, mountId: string): Promise<void> => {
    await db.execute(
      'UPDATE sessions SET active_mount_id = ?, active_project_id = ? WHERE id = ?',
      [mountId, 'project-api', sessionId],
    );
  };

  it('clears both destination columns with the selection it deletes', async () => {
    const db = await seedTwoMounts();
    await chooseDestination(db, 'mount-one');

    await deleteSessionMount({ db, sessionId, mountId: 'mount-one' as MountId });

    expect(await destinationOf(db)).toEqual({ mountId: null, projectId: null });
    expect((await listSessionMounts({ db, sessionId })).map((mount) => mount.id)).toEqual([
      'mount-two',
    ]);
  });

  it('leaves a destination that names another mount alone', async () => {
    const db = await seedTwoMounts();
    await chooseDestination(db, 'mount-two');

    await deleteSessionMount({ db, sessionId, mountId: 'mount-one' as MountId });

    expect(await destinationOf(db)).toEqual({ mountId: 'mount-two', projectId: 'project-api' });
  });
});

describe('detachSessionMounts', () => {
  const retainedPath = (worktreePath: string) => ({
    id: 'retained-1',
    workspaceId,
    projectId: null,
    sourceSessionId: sessionId,
    sourceMountId: 'mount' as MountId,
    repoRoot: '/tmp/repo',
    worktreePath,
    branch: 'feature',
    reason: 'session_delete' as const,
    lastCheckedAt: null,
    createdAt: new Date(1).toISOString() as IsoDateTime,
    updatedAt: new Date(1).toISOString() as IsoDateTime,
  });

  const seedMountWithLinks = async (db: Database): Promise<void> => {
    await insertSessionWorktree(db, {
      id: 'mount',
      sessionId,
      worktreePath: '/tmp/wt/mount',
      branch: 'feature',
      parallelIndex: 0,
      createdAt: Date.now(),
    });
    await db.execute('UPDATE sessions SET active_mount_id = ? WHERE id = ?', ['mount', sessionId]);
    await db.execute(
      `INSERT INTO mount_pr_links
         (id, mount_id, provider, host, repo_slug, pr_number, head_branch, base_branch, url,
          state, snapshot_json, last_observed_at, created_at, updated_at)
       VALUES ('link-1', 'mount', 'github', 'github.com', 'acme/app', 7, 'feature', 'main',
               'https://github.com/acme/app/pull/7', 'merged', '{}', 1, 1, 1)`,
    );
    await db.execute(
      `INSERT INTO mount_operations
         (id, session_id, mount_id, request_id, kind, status, expected_revision, input_json,
          created_at, updated_at)
       VALUES ('operation-1', ?, 'mount', 'req-1', 'unmount', 'succeeded', 0, '{}', 1, 1)`,
      [sessionId],
    );
  };

  it('keeps the mount row and its request links while releasing the path', async () => {
    const db = await seed();
    await seedMountWithLinks(db);

    await detachSessionMounts({
      db,
      sessionId,
      detached: [{ mountId: 'mount' as MountId, diskState: 'removed' }],
      retained: [],
    });

    const mounts = await listSessionMounts({ db, sessionId });
    const links = await db.select<{ readonly id: string }>('SELECT id FROM mount_pr_links', []);
    const operations = await db.select<{ readonly id: string }>(
      'SELECT id FROM mount_operations',
      [],
    );
    const sessions = await db.select<{ readonly active_mount_id: string | null }>(
      'SELECT active_mount_id FROM sessions WHERE id = ?',
      [sessionId],
    );
    expect(mounts[0]).toMatchObject({
      id: 'mount',
      worktreePath: null,
      lastWorktreePath: '/tmp/wt/mount',
      isAttached: false,
      diskState: 'removed',
    });
    expect(links.map((link) => link.id)).toEqual(['link-1']);
    expect(operations.map((operation) => operation.id)).toEqual(['operation-1']);
    expect(sessions[0]?.active_mount_id).toBeNull();
  });

  it('stops claiming the released path for ownership and lets another mount take it', async () => {
    const db = await seed();
    await seedMountWithLinks(db);

    await detachSessionMounts({
      db,
      sessionId,
      detached: [{ mountId: 'mount' as MountId, diskState: 'removed' }],
      retained: [],
    });
    await db.execute('UPDATE sessions SET deleted_at = ? WHERE id = ?', [Date.now(), sessionId]);
    await insertSessionWorktree(db, {
      id: 'reuse',
      sessionId: otherSessionId,
      worktreePath: '/tmp/wt/mount',
      branch: 'feature',
      parallelIndex: 0,
      createdAt: Date.now(),
    });

    const ownership = await listMountPathOwnership(db);
    expect(ownership.map((row) => [row.mountId, row.worktreePath])).toEqual([
      ['reuse', '/tmp/wt/mount'],
    ]);
  });

  it('records a kept directory as retained so it never reads as an orphan', async () => {
    const db = await seed();
    await seedMountWithLinks(db);

    await detachSessionMounts({
      db,
      sessionId,
      detached: [{ mountId: 'mount' as MountId, diskState: 'present' }],
      retained: [retainedPath('/tmp/wt/mount')],
    });

    const rows = await db.select<{ readonly worktree_path: string; readonly reason: string }>(
      'SELECT worktree_path, reason FROM retained_worktree_paths',
      [],
    );
    const mounts = await listSessionMounts({ db, sessionId });
    expect(rows).toEqual([{ worktree_path: '/tmp/wt/mount', reason: 'session_delete' }]);
    expect(mounts[0]).toMatchObject({ worktreePath: null, diskState: 'present' });
  });

  it('refuses a new mount on a path a retained record still owns', async () => {
    const db = await seed();
    await seedMountWithLinks(db);
    await detachSessionMounts({
      db,
      sessionId,
      detached: [{ mountId: 'mount' as MountId, diskState: 'present' }],
      retained: [retainedPath('/tmp/wt/mount')],
    });

    await expect(
      insertSessionWorktree(db, {
        id: 'reuse',
        sessionId: otherSessionId,
        worktreePath: '/tmp/wt/mount',
        branch: 'feature',
        parallelIndex: 0,
        createdAt: Date.now(),
      }),
    ).rejects.toThrow();
  });

  it('releases a mount the caller forgot to name', async () => {
    const db = await seed();
    await seedMountWithLinks(db);
    await insertSessionWorktree(db, {
      id: 'second',
      sessionId,
      worktreePath: '/tmp/wt/second',
      branch: 'feature-2',
      parallelIndex: 1,
      createdAt: Date.now(),
    });

    await detachSessionMounts({
      db,
      sessionId,
      detached: [{ mountId: 'mount' as MountId, diskState: 'removed' }],
      retained: [],
    });

    const mounts = await listSessionMounts({ db, sessionId });
    expect(mounts.map((mount) => [mount.id, mount.worktreePath, mount.diskState])).toEqual([
      ['mount', null, 'removed'],
      ['second', null, 'unchecked'],
    ]);
  });
});

describe('deleteSession', () => {
  it('clears the active mount reference before cascading mount deletion', async () => {
    const db = await seed();
    await insertSessionWorktree(db, {
      id: 'mount',
      sessionId,
      worktreePath: '/tmp/wt/mount',
      branch: 'feature',
      parallelIndex: 0,
      createdAt: Date.now(),
    });
    await db.execute('UPDATE sessions SET active_mount_id = ? WHERE id = ?', ['mount', sessionId]);

    await deleteSession(db, sessionId);

    expect(await db.select('SELECT id FROM sessions WHERE id = ?', [sessionId])).toEqual([]);
    expect(await listSessionMounts({ db, sessionId })).toEqual([]);
  });
});

type InsertMountParams = {
  readonly db: Database;
  readonly id: string;
  readonly worktreePath: string;
};

describe('mount path guards', () => {
  const insertMount = async ({ db, id, worktreePath }: InsertMountParams): Promise<void> =>
    insertSessionWorktree(db, {
      id,
      sessionId,
      worktreePath,
      branch: `branch-${id}`,
      parallelIndex: 0,
      createdAt: Date.now(),
    });

  it('refuses a second mount on an owned path and writes nothing', async () => {
    const db = await seed();
    await insertMount({ db, id: 'first', worktreePath: '/tmp/wt/shared' });

    await expect(
      insertMount({ db, id: 'second', worktreePath: '/tmp/wt/shared' }),
    ).rejects.toBeInstanceOf(UniqueViolationError);
    expect((await listSessionMounts({ db, sessionId })).map((mount) => mount.id)).toEqual([
      'first',
    ]);
  });

  it('returns false on a stale revision and leaves the mount as it was', async () => {
    const db = await seed();
    await insertMount({ db, id: 'first', worktreePath: '/tmp/wt/first' });

    const updated = await updateSessionMountLifecycle({
      db,
      sessionId,
      mountId: 'first' as MountId,
      worktreePath: null,
      isAttached: false,
      diskState: 'removed',
      expectedRevision: 5,
      updatedAt: new Date().toISOString() as IsoDateTime,
    });

    expect(updated).toBe(false);
    expect((await listSessionMounts({ db, sessionId }))[0]).toMatchObject({
      worktreePath: '/tmp/wt/first',
      revision: 0,
    });
  });

  it('refuses to move a mount onto a path another mount owns', async () => {
    const db = await seed();
    await insertMount({ db, id: 'first', worktreePath: '/tmp/wt/first' });
    await insertMount({ db, id: 'second', worktreePath: '/tmp/wt/second' });

    await expect(
      updateSessionMountLifecycle({
        db,
        sessionId,
        mountId: 'second' as MountId,
        worktreePath: '/tmp/wt/first',
        isAttached: true,
        diskState: 'present',
        expectedRevision: 0,
        updatedAt: new Date().toISOString() as IsoDateTime,
      }),
    ).rejects.toBeInstanceOf(UniqueViolationError);
    const second = (await listSessionMounts({ db, sessionId })).find(
      (mount) => mount.id === 'second',
    );
    expect(second).toMatchObject({ worktreePath: '/tmp/wt/second', revision: 0 });
  });
});

describe('listSessionMounts for detached mounts', () => {
  it('lists the mounts that are no longer attached, whatever their disk state', async () => {
    const db = await seed();
    for (const id of ['wt-live', 'wt-removed', 'wt-missing', 'wt-unchecked']) {
      await insertSessionWorktree(db, {
        id,
        sessionId,
        worktreePath: `/tmp/wt/${id}`,
        branch: `hl/${id}`,
        parallelIndex: 0,
        createdAt: Date.now(),
      });
    }
    for (const [id, diskState] of [
      ['wt-removed', 'removed'],
      ['wt-missing', 'missing'],
      ['wt-unchecked', 'unchecked'],
    ] as const) {
      await db.execute(
        `UPDATE session_worktrees SET worktree_path = NULL, is_attached = 0, disk_state = '${diskState}' WHERE id = '${id}'`,
      );
    }

    const detached = await listSessionMounts({ db, sessionIds: [sessionId, otherSessionId] });

    expect(detached.map((mount) => mount.id).sort()).toEqual([
      'wt-missing',
      'wt-removed',
      'wt-unchecked',
    ]);
    expect(await listSessionMounts({ db, sessionIds: [] })).toEqual([]);
  });
});
