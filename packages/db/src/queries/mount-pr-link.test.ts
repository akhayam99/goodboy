import { describe, expect, it } from 'vitest';
import { brandId } from '@goodboy/types';
import type {
  IsoDateTime,
  MountId,
  MountPullRequestLink,
  ProjectId,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  findWorkspacePullRequestLink,
  listMergedRequestHeads,
  listMountPullRequestLinks,
  listWorkspacePullRequestLinks,
  upsertMountPullRequestLink,
} from './mount-pr-link';
import { insertSessionWorktree } from './session-worktree';

const sessionId = brandId<SessionId>({ value: 'session' });
const mountId = brandId<MountId>({ value: 'mount' });
const projectId = brandId<ProjectId>({ value: 'ledger' });
const at = (ms: number): IsoDateTime => brandId<IsoDateTime>({ value: new Date(ms).toISOString() });

const seed = async (): Promise<Database> => {
  const db = await makeMigratedTestDatabase();
  await db.execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    ['workspace', 'Harborline', '/tmp/harborline', 1, 1],
  );
  await db.execute(
    `INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
     VALUES (?, 'workspace', 'ledger-core', '/repos/ledger-core', 'repo', 1, 1)`,
    [projectId],
  );
  await db.execute(
    'INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [sessionId, 'workspace', 'Close the ledger month', 'idle', 1, 1],
  );
  await insertSessionWorktree(db, {
    id: mountId,
    sessionId,
    projectId,
    worktreePath: '/tmp/wt/ledger',
    branch: 'goodboy/ledger-close',
    parallelIndex: 0,
    createdAt: 1,
  });
  return db;
};

const link = (patch: Partial<MountPullRequestLink>): MountPullRequestLink => ({
  id: 'link-1',
  mountId,
  provider: 'github',
  host: 'github.com',
  repoSlug: 'harborline/ledger-core',
  prNumber: 12,
  headBranch: 'goodboy/ledger-close',
  baseBranch: 'main',
  url: 'https://github.com/harborline/ledger-core/pull/12',
  state: 'open',
  snapshot: {},
  lastObservedAt: at(2),
  createdAt: at(1),
  updatedAt: at(2),
  ...patch,
});

describe('mount pull request merged head', () => {
  it('records the merged head and keeps it when a later poll has none', async () => {
    const db = await seed();
    await upsertMountPullRequestLink({ db, sessionId, link: link({}) });
    await upsertMountPullRequestLink({
      db,
      sessionId,
      link: link({ state: 'merged', mergedHeadSha: 'abc123', mergedAt: at(5) }),
    });
    await upsertMountPullRequestLink({ db, sessionId, link: link({ state: 'merged' }) });

    const [stored] = await listMountPullRequestLinks({ db, sessionId, mountId });

    expect(stored?.mergedHeadSha).toBe('abc123');
    expect(stored?.mergedAt).toBe(at(5));
  });

  it('lists merged heads by branch for a project', async () => {
    const db = await seed();
    await upsertMountPullRequestLink({
      db,
      sessionId,
      link: link({ state: 'merged', mergedHeadSha: 'abc123', mergedAt: at(5) }),
    });
    await upsertMountPullRequestLink({
      db,
      sessionId,
      link: link({ id: 'link-2', prNumber: 13, headBranch: 'goodboy/fx-rates' }),
    });

    expect(await listMergedRequestHeads({ db, projectId })).toEqual({
      'goodboy/ledger-close': 'abc123',
    });
  });

  it('lists the links of the live sessions of a workspace with their session', async () => {
    const db = await seed();
    await upsertMountPullRequestLink({ db, sessionId, link: link({}) });

    const workspaceId = brandId<WorkspaceId>({ value: 'workspace' });
    const found = await listWorkspacePullRequestLinks({ db, workspaceId });
    expect(found.map((entry) => [entry.sessionId, entry.link.prNumber])).toEqual([[sessionId, 12]]);

    await db.execute("UPDATE sessions SET archived_at = 5 WHERE id = 'session'");
    expect(await listWorkspacePullRequestLinks({ db, workspaceId })).toEqual([]);
  });

  it('lists the links of every branch of the sessions, whatever the host and disk state', async () => {
    const db = await seed();
    await upsertMountPullRequestLink({
      db,
      sessionId,
      link: link({ provider: 'gitlab', host: 'gitlab.example.test', state: 'merged' }),
    });

    const attached = await listMountPullRequestLinks({ db, sessionIds: [sessionId] });
    expect(attached.map((entry) => [entry.provider, entry.state])).toEqual([['gitlab', 'merged']]);

    await db.execute(
      "UPDATE session_worktrees SET worktree_path = NULL, is_attached = 0, disk_state = 'missing' WHERE id = 'mount'",
    );
    const found = await listMountPullRequestLinks({ db, sessionIds: [sessionId] });

    expect(found.map((entry) => [entry.provider, entry.state])).toEqual([['gitlab', 'merged']]);
    expect(await listMountPullRequestLinks({ db, sessionIds: [] })).toEqual([]);
  });
});

describe('findWorkspacePullRequestLink', () => {
  const workspaceId = brandId<WorkspaceId>({ value: 'workspace' });

  it('finds the pull request by repository or project name, in its own workspace only', async () => {
    const db = await seed();
    await upsertMountPullRequestLink({ db, sessionId, link: link({}) });

    const bySlug = await findWorkspacePullRequestLink({
      db,
      workspaceId,
      repo: 'harborline/ledger-core',
      prNumber: 12,
    });
    const byProject = await findWorkspacePullRequestLink({
      db,
      workspaceId,
      repo: 'ledger-core',
      prNumber: 12,
    });

    expect(bySlug?.link.repoSlug).toBe('harborline/ledger-core');
    expect(bySlug?.projectId).toBe(projectId);
    expect(byProject?.link.mountId).toBe(mountId);
    expect(
      await findWorkspacePullRequestLink({
        db,
        workspaceId: 'northwind',
        repo: 'harborline/ledger-core',
        prNumber: 12,
      }),
    ).toBeNull();
  });

  it('answers nothing when a project name fits two repositories', async () => {
    const db = await seed();
    await upsertMountPullRequestLink({ db, sessionId, link: link({}) });
    await upsertMountPullRequestLink({
      db,
      sessionId,
      link: link({ id: 'link-2', repoSlug: 'northwind/ledger-core' }),
    });

    expect(
      await findWorkspacePullRequestLink({ db, workspaceId, repo: 'ledger-core', prNumber: 12 }),
    ).toBeNull();
  });
});
