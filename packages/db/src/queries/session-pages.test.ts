import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type MountId,
  type ProjectId,
  type SessionId,
} from '@goodboy/types';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { upsertMountPullRequestLink } from './mount-pr-link';
import { upsertSessionExternalTask } from './session-external-task';
import { listSessionPages } from './session-pages';
import { insertSessionWorktree } from './session-worktree';

const OWN = brandId<SessionId>({ value: 'own' });
const OTHER = brandId<SessionId>({ value: 'other' });
const PROJECT = brandId<ProjectId>({ value: 'ledger' });
const AT = brandId<IsoDateTime>({ value: new Date(1).toISOString() });
const PULL = 'https://github.com/harborline/ledger-core/pull/';

type SeedSessionParams = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly number: number;
};

const seedSession = async ({ db, sessionId, number }: SeedSessionParams): Promise<void> => {
  const mountId = brandId<MountId>({ value: `mount-${sessionId}` });
  await db.execute(
    `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
     VALUES (?, 'workspace', 'Close the month', 'idle', 1, 1)`,
    [sessionId],
  );
  await insertSessionWorktree(db, {
    id: mountId,
    sessionId,
    projectId: PROJECT,
    worktreePath: `/tmp/wt/${sessionId}`,
    branch: `goodboy/${sessionId}`,
    parallelIndex: 0,
    createdAt: 1,
  });
  await upsertMountPullRequestLink({
    db,
    sessionId,
    link: {
      id: `link-${sessionId}`,
      mountId,
      provider: 'github',
      host: 'github.com',
      repoSlug: 'harborline/ledger-core',
      prNumber: number,
      headBranch: `goodboy/${sessionId}`,
      baseBranch: 'main',
      url: `${PULL}${number}`,
      state: 'open',
      snapshot: {},
      lastObservedAt: AT,
      createdAt: AT,
      updatedAt: AT,
    },
  });
  await upsertSessionExternalTask({
    db,
    task: {
      sessionId,
      provider: 'linear',
      externalId: `task-${number}`,
      identifier: `ACME-${number}`,
      url: `https://tasks.acme.test/ACME-${number}`,
      title: 'Close the month',
      createdAt: AT,
    },
  });
};

describe('the pages of a session', () => {
  it('are its own pull request, task and repository, never those of another', async () => {
    const db = await makeMigratedTestDatabase();
    await db.execute(
      `INSERT INTO workspaces (id, name, slug, created_at, updated_at)
       VALUES ('workspace', 'Harborline', 'harborline', 1, 1)`,
    );
    await db.execute(
      `INSERT INTO projects
         (id, workspace_id, name, root_path, kind, remote_url, created_at, updated_at)
       VALUES (?, 'workspace', 'ledger-core', '/repos/ledger-core', 'repo',
               'git@github.com:harborline/ledger-core.git', 1, 1)`,
      [PROJECT],
    );
    await seedSession({ db, sessionId: OWN, number: 12 });
    await seedSession({ db, sessionId: OTHER, number: 40 });

    const own = await listSessionPages({ db, sessionId: OWN });

    expect([...own.pages].sort()).toEqual([`${PULL}12`, 'https://tasks.acme.test/ACME-12']);
    expect(own.remotes).toEqual(['git@github.com:harborline/ledger-core.git']);
  });

  it('are none for a session that has nothing linked', async () => {
    const db = await makeMigratedTestDatabase();
    expect(await listSessionPages({ db, sessionId: OWN })).toEqual({ pages: [], remotes: [] });
  });
});
