// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type MountId,
  type MountPullRequestLink,
  type SessionMountView,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { at, paymentsApi, seedColumn, sessionOf } from '../../workspace/testing/sessionColumn';
import { mountFactsFor } from './mount';

const NOW = at('2026-10-07T09:00:00.000Z');
const MOUNT = brandId<MountId>({ value: 'mount-payments' });
const SESSION = sessionOf({ goal: 'Harborline duplicate credit' });

const VIEW: SessionMountView = {
  id: MOUNT,
  sessionId: SESSION.id,
  projectId: paymentsApi.id,
  worktreePath: null,
  lastWorktreePath: '/work/payments-api',
  branch: 'hl/fix-duplicate-credit',
  baseBranch: 'main',
  parallelIndex: 0,
  mountName: 'payments-api',
  repoSlug: null,
  repoRoot: '/work/payments-api',
  isAttached: false,
  diskState: 'removed',
  revision: 1,
  createdAt: NOW,
  updatedAt: NOW,
};

type LinkParams = {
  readonly headBranch: string;
};

const linkOf = ({ headBranch }: LinkParams): MountPullRequestLink => ({
  id: 'link-payments',
  mountId: MOUNT,
  provider: 'github',
  host: 'github.com',
  repoSlug: 'harborline/payments-api',
  prNumber: 318,
  headBranch,
  baseBranch: 'main',
  url: 'https://example.test/pull/318',
  state: 'open',
  snapshot: null,
  mergedAt: null,
  lastObservedAt: NOW,
  createdAt: NOW,
  updatedAt: NOW,
});

let useAppStore: StoryStore;

const fetchedFor = ({ headBranch }: LinkParams): number | null => {
  useAppStore.setState({ mountPrLinks: { [MOUNT]: linkOf({ headBranch }) } });
  const facts = mountFactsFor({
    state: useAppStore.getState(),
    sessionId: SESSION.id,
    mountId: MOUNT,
    status: null,
    remoteKind: null,
  });
  return facts?.fetchableRequest?.prNumber ?? null;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  seedColumn({ store: useAppStore, sessions: [SESSION], currentSessionId: SESSION.id });
  useAppStore.setState({
    sessionMounts: { [SESSION.id]: [VIEW] },
    sessionProjectMounts: {},
    mountGithub: {},
    mountRequests: {},
  });
});

describe('the pull request a gone branch comes back from', () => {
  it('is the one opened from that branch', () => {
    expect(fetchedFor({ headBranch: VIEW.branch })).toBe(318);
  });

  it('is never the one of an earlier branch of the same folder', () => {
    expect(fetchedFor({ headBranch: 'hl/an-older-branch' })).toBeNull();
  });
});
