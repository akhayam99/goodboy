// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type MountId,
  type ProjectId,
  type ResolvePublication,
  type SessionId,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../storyHarness';

const h = vi.hoisted(() => ({
  listPublications: vi.fn<() => Promise<ReadonlyArray<ResolvePublication>>>(),
  listThreads: vi.fn(async () => []),
  setPhase: vi.fn(async () => undefined),
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../storyHarness')).dbModuleMock({
    listResolvePublicationsForSession: h.listPublications,
    listResolvePublicationThreads: h.listThreads,
    setResolvePublicationPhase: h.setPhase,
  }),
);

const sessionId = brandId<SessionId>({ value: 'session-harborline' });
const mountId = brandId<MountId>({ value: 'mount-ledger-core' });
const WORKTREE = '/worktrees/ledger-core';
const PUBLICATION: ResolvePublication = {
  id: 'pub-1',
  sessionId,
  repo: 'acme/ledger-core',
  prNumber: 12,
  branch: 'hl/retry-cap',
  targetRef: 'refs/heads/hl/retry-cap',
  localHead: '4f21c8b',
  remoteHead: null,
  commitShas: ['4f21c8b'],
  candidateIds: [],
  approvedItemIds: [],
  requiresPush: true,
  mountTarget: { mountId, mountRevision: 1, worktreePath: WORKTREE },
  phase: 'previewed',
  pushedHead: null,
  confirmedAt: null,
  completedAt: null,
  holder: null,
  heartbeatAt: null,
  error: null,
  createdAt: 1,
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  h.listPublications.mockResolvedValue([PUBLICATION]);
  h.listThreads.mockResolvedValue([]);
  h.setPhase.mockClear();
  store.setState({
    sessionProjectMounts: {
      [sessionId]: [
        {
          mountId,
          sessionId,
          projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
          mountName: 'ledger-core',
          worktreePath: WORKTREE,
          lastWorktreePath: WORKTREE,
          repoRoot: '/repos/ledger-core',
          branch: 'hl/retry-cap',
          baseBranch: null,
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 1,
        },
      ],
    },
    sessionPhaseRuns: {
      [sessionId]: [
        anAgent({
          sessionId,
          name: 'Add the retry cap',
          kind: 'implementer',
          status: 'running',
          mountId,
        }),
      ],
    },
  });
});

describe('publishConversations while an agent works in the folder', () => {
  it('names the agent and leaves the publication and its comments as they were', async () => {
    await expect(
      store.getState().publishConversations({ sessionId, publicationId: PUBLICATION.id }),
    ).rejects.toThrow('Add the retry cap works in this folder. Stop it or wait.');

    expect(h.setPhase).not.toHaveBeenCalled();
  });
});
