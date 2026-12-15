import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { upsertMountPullRequestLink } from '@goodboy/db';
import { AUTO_SEED_SESSION, seedAutoSession } from '@goodboy/db/test-helpers/auto-seeds';
import type { IsoDateTime, MountPullRequestLink } from '@goodboy/types';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  type StoryStore,
} from '../../../storyHarness';
import {
  at,
  paymentsApi,
  seedColumn,
  sessionOf,
} from '../../../../features/workspace/testing/sessionColumn';
import { stageInfoOf } from '../../session-view/stageInfoOf';
import { loadWorkspaceMountHistory, mountHistoryPatchOf } from './loadWorkspaceMountHistory';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);

const MOUNT_ID = 'mount-ledger-core';
const DATE = at('2026-10-07T09:00:00.000Z');

type LinkParams = {
  readonly state: MountPullRequestLink['state'];
};

const linkOf = ({ state }: LinkParams): MountPullRequestLink => ({
  id: 'link-payments-api',
  mountId: MOUNT_ID as MountPullRequestLink['mountId'],
  provider: 'github',
  host: 'github.com',
  repoSlug: 'harborline/payments-api',
  prNumber: 41,
  headBranch: 'harborline/retry-webhooks',
  baseBranch: 'main',
  url: 'https://github.com/harborline/payments-api/pull/41',
  state,
  snapshot: {},
  mergedAt: state === 'merged' ? (DATE as IsoDateTime) : null,
  lastObservedAt: DATE,
  createdAt: DATE,
  updatedAt: DATE,
});

type SeedParams = LinkParams & {
  readonly diskState: 'removed' | 'missing' | 'unchecked';
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
});

const seedDetachedMount = async ({ state, diskState }: SeedParams) => {
  const db = storySqlite();
  await seedAutoSession({ db });
  await db.execute(
    `INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
     VALUES (?, 'workspace-harborline', 'payments-api', '/tmp/payments-api', 'repo', 1, 1)`,
    [paymentsApi.id],
  );
  await db.execute(
    `UPDATE session_worktrees
     SET project_id = ?, branch = 'harborline/retry-webhooks', worktree_path = NULL,
         is_attached = 0, disk_state = ?
     WHERE id = ?`,
    [paymentsApi.id, diskState, MOUNT_ID],
  );
  await upsertMountPullRequestLink({
    db,
    sessionId: AUTO_SEED_SESSION,
    link: linkOf({ state }),
  });
};

const stageAfterLoad = async () => {
  const session = { ...sessionOf({ goal: 'Retry webhooks' }), id: AUTO_SEED_SESSION };
  seedColumn({ store: useAppStore, sessions: [session], currentSessionId: null });
  expect(stageInfoOf(useAppStore.getState(), session).stage).not.toBe('done');
  const history = await loadWorkspaceMountHistory({
    projects: [paymentsApi],
    sessionIds: [AUTO_SEED_SESSION],
  });
  useAppStore.setState(mountHistoryPatchOf({ state: useAppStore.getState(), mounts: {}, history }));
  return stageInfoOf(useAppStore.getState(), session);
};

describe('a session whose merged branch was deleted, read on the next workspace load', () => {
  it.each(['removed', 'missing', 'unchecked'] as const)(
    'is done when the detached mount is %s on disk',
    async (diskState) => {
      await seedDetachedMount({ state: 'merged', diskState });

      const info = await stageAfterLoad();

      expect(info.stage).toBe('done');
      expect(info.reason).toBe('PR #41 merged');
    },
  );

  it('does not turn a closed request into done', async () => {
    await seedDetachedMount({ state: 'closed', diskState: 'missing' });

    const info = await stageAfterLoad();

    expect(info.stage).not.toBe('done');
  });
});
