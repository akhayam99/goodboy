// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MountOperation, SessionMount } from '@goodboy/types';

const h = vi.hoisted(() => ({
  listOperations: vi.fn(async (): Promise<ReadonlyArray<MountOperation>> => []),
  listMounts: vi.fn(async (): Promise<ReadonlyArray<SessionMount>> => []),
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../storyHarness')).dbModuleMock({
    listMountOperations: h.listOperations,
    listSessionMounts: h.listMounts,
  }),
);

import type { MountCleanupProposal } from '@goodboy/types';
import { TEST_NOW } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../storyHarness';
import { gitlabMrFixture } from '../mount-request/testing/gitlabMrFixture';
import { cleanupRequestId } from './cleanupProposals';

const { session, ledger, ledgerMount } = gitlabMrFixture;
const BRANCH = 'ak/ledger-core';
const FOLDER = '/worktrees/ledger-core';

let useAppStore: StoryStore;

type ReasonParams = { readonly reason: MountCleanupProposal['reason'] };

const proposalOf = ({ reason }: ReasonParams): MountCleanupProposal => ({
  requestId: cleanupRequestId({ mountId: ledgerMount, branch: BRANCH, reason }),
  sessionId: session.id,
  mountId: ledgerMount,
  projectId: ledger.id,
  reason,
  repoRoot: '/repos/ledger-core',
  worktreePath: FOLDER,
  branch: BRANCH,
  sizeBytes: 4096,
  request: null,
  createdAt: TEST_NOW,
});

const operationOf = ({ reason }: ReasonParams): MountOperation => {
  const proposal = proposalOf({ reason });
  return {
    id: `operation-${reason}`,
    sessionId: session.id,
    mountId: ledgerMount,
    requestId: proposal.requestId,
    kind: 'remove',
    status: 'pending',
    expectedRevision: 0,
    input: proposal,
    result: null,
    errorCode: null,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
  };
};

const load = () => useAppStore.getState().loadMountCleanupProposals({ sessionId: session.id });

const offered = () =>
  (useAppStore.getState().mountCleanupProposals[session.id] ?? []).map(
    (proposal) => proposal.reason,
  );

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const seed = gitlabMrFixture.seedState();
  useAppStore.setState({ ...seed, mountCleanupProposals: {} });
  h.listMounts.mockResolvedValue(seed.sessionMounts[session.id] ?? []);
  h.listOperations.mockReset();
});

describe('reading the saved cleanup offers of a session', () => {
  it('leaves the archive offer out once the session is active again', async () => {
    h.listOperations.mockResolvedValue([
      operationOf({ reason: 'archive' }),
      operationOf({ reason: 'merge_cleanup' }),
    ]);

    await load();
    expect(offered()).toEqual(['merge_cleanup']);

    useAppStore.setState({ sessions: [] });
    await load();
    expect(offered()).toEqual(['archive', 'merge_cleanup']);
  });

  it('reads again when an offer settles while the old list is on its way', async () => {
    useAppStore.setState({
      mountCleanupProposals: { [session.id]: [proposalOf({ reason: 'merge_cleanup' })] },
    });
    h.listOperations.mockImplementationOnce(async () => {
      useAppStore.setState({ mountCleanupProposals: { [session.id]: [] } });
      return [operationOf({ reason: 'merge_cleanup' })];
    });
    h.listOperations.mockResolvedValue([]);

    await load();

    expect(offered()).toEqual([]);
  });
});
