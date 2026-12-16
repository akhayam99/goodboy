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
import type { DeletedBranch } from '@goodboy/types';
import { TEST_NOW, aProject, aSession } from '@goodboy/types/testing';
import type { ProjectBranch } from '../../worktree/branchCleanup';
import { branchSelectKey } from '../components/BranchesSection/branchSelectKey';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { branchTargetOf } from './branchTargetOf';

const session = aSession({ goal: 'Round rates half to even' });
const project = aProject({ name: 'ledger-core', baseBranch: 'main' });

const BRANCH: ProjectBranch = {
  name: 'hl/feat-rates',
  sha: 'c0ffee1',
  authorEmail: null,
  lastCommitAt: Math.floor(Date.now() / 1000),
  location: 'local-only',
  mergeState: { kind: 'not-merged', ahead: 2 },
  isSafeToDelete: false,
  behind: 0,
};

const KEY = branchSelectKey({ projectId: project.id, branch: BRANCH.name });

const DELETED: DeletedBranch = {
  id: 'deleted-1',
  workspaceId: project.workspaceId,
  projectId: project.id,
  sessionId: session.id,
  repoRoot: project.rootPath,
  branch: BRANCH.name,
  sha: BRANCH.sha,
  keepRef: 'refs/goodboy/deleted/hl/feat-rates',
  onOrigin: false,
  deletedAt: TEST_NOW,
  restoredAt: null,
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    sessions: [session],
    projects: [project],
    branchScans: {
      [project.id]: {
        status: 'ready',
        scan: { userEmail: null, branches: [BRANCH] },
        goodboy: [{ projectId: project.id, branch: BRANCH.name, sessionId: session.id }],
      },
    },
    loadProjectBranches: vi.fn(async () => undefined),
  });
});

const deleteOfKey = () => {
  const target = branchTargetOf({ state: store.getState(), key: KEY, now: Date.now() });
  if (target === null) {
    throw new Error('the branch target is missing');
  }
  return target.facts.onDelete;
};

describe('the branch target of the storage list', () => {
  it('deletes the named branch of the named project and offers its undo', async () => {
    const deleteBranches = vi.fn(async () => ({ deleted: [DELETED], kept: [] }));
    const restoreDeletedBranches = vi.fn(async () => undefined);
    store.setState({ deleteBranches, restoreDeletedBranches });

    await deleteOfKey()();

    expect(deleteBranches).toHaveBeenCalledWith({
      targets: [
        {
          projectId: project.id,
          branch: BRANCH.name,
          sha: BRANCH.sha,
          sessionId: session.id,
          alsoOrigin: false,
        },
      ],
    });
    expect(await store.getState().undoLastOperation()).toBe(true);
    expect(restoreDeletedBranches).toHaveBeenCalledWith({ ids: [DELETED.id] });
  });

  it('throws what git kept and offers no undo, so a retry deletes it', async () => {
    store.setState({
      deleteBranches: vi.fn(async () => ({ deleted: [], kept: ['hl/feat-rates moved.'] })),
    });

    await expect(deleteOfKey()()).rejects.toThrow('hl/feat-rates moved.');
    expect(store.getState().undoStack).toEqual([]);

    const deleteBranches = vi.fn(async () => ({ deleted: [DELETED], kept: [] }));
    store.setState({ deleteBranches });
    await deleteOfKey()();

    expect(deleteBranches).toHaveBeenCalledTimes(1);
    expect(store.getState().undoStack).toHaveLength(1);
  });

  it('names no target for a key that is not listed', () => {
    expect(
      branchTargetOf({ state: store.getState(), key: 'ledger-core:gone', now: Date.now() }),
    ).toBeNull();
  });
});
