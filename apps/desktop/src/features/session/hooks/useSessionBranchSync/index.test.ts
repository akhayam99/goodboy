// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { WorktreeStatus } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { resetWorktreeStatusCache } from '../../../../store/runtime/worktreeStatuses/cache';
import { readOnlyOnline } from '../../../../store/runtime/worktreeStatuses/onlyOnline';
import { selectMountBranchObservation } from '../../../../store/slices/project-mounts/selectors';
import { worktreeStatusOf } from '../../../../test/worktreeStatusOf';
import {
  ledgerCore,
  harborline,
  at,
  mountOf,
  sessionOf,
} from '../../../workspace/testing/sessionColumn';
import { useSessionBranchSync } from './index';

const RENAMED = 'ak/renamed-by-an-agent';

const session = sessionOf({ goal: 'Reconcile the Harborline ledger export' });
const mount = mountOf({ session, project: ledgerCore });

type StatusParams = {
  readonly ahead: number;
  readonly behind: number;
};

const statusOf = ({ ahead, behind }: StatusParams): WorktreeStatus => ({
  ...worktreeStatusOf({ ahead }),
  branch: RENAMED,
  upstreamDistance: { kind: 'known', ahead, behind },
});

const originOf = () => ({
  remoteSha: 'online-sha',
  knownRemoteSha: null,
  commits: [],
  onlyOnline: [{ sha: '7c41e0a9b8c7', subject: 'Round the ledger totals', author: 'Northwind' }],
  fetchError: null,
});

const worktreeReads = (): number =>
  storySpies.tauriInvoke.mock.calls.filter(([command]) => command === 'worktree_status').length;

const observationOf = () =>
  selectMountBranchObservation({
    state: store.getState(),
    sessionId: session.id,
    mountId: mount.mountId,
  });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resetWorktreeStatusCache();
  stubStoryInvoke({
    worktree_status: statusOf({ ahead: 2, behind: 0 }),
    history_origin_ahead: originOf(),
    worktree_branch_holder: null,
    worktree_status_batch: [],
  });
  store.setState({
    workspaces: [harborline],
    currentWorkspaceId: harborline.id,
    projects: [ledgerCore],
    sessions: [session],
    sessionProjectMounts: { [session.id]: [mount] },
  });
});

afterEach(() => {
  cleanup();
  resetWorktreeStatusCache();
});

describe('useSessionBranchSync', () => {
  it('notes the branch an agent switched to once the session is on screen', async () => {
    renderHook(() => useSessionBranchSync({ session }));

    await waitFor(() =>
      expect(observationOf()).toMatchObject({
        state: 'mismatch',
        recordedBranch: mount.branch,
        observedBranch: RENAMED,
      }),
    );
  });

  it('reads the branch again when a turn ends, even though no file changed', async () => {
    renderHook(() => useSessionBranchSync({ session }));
    await waitFor(() => expect(worktreeReads()).toBe(1));

    act(() => {
      store.setState({
        sessionPhaseRuns: {
          [session.id]: [
            anAgent({ sessionId: session.id, lastFinishedAt: at('2026-08-27T10:00:00.000Z') }),
          ],
        },
      });
    });

    await waitFor(() => expect(worktreeReads()).toBe(2));
  });

  it('reads the online copy when the branch differs from it', async () => {
    stubStoryInvoke({
      worktree_status: statusOf({ ahead: 2, behind: 1 }),
      history_origin_ahead: originOf(),
      worktree_branch_holder: null,
    });

    renderHook(() => useSessionBranchSync({ session }));

    await waitFor(() =>
      expect(readOnlyOnline({ mountId: mount.mountId, branch: RENAMED })).toEqual([
        { sha: '7c41e0a9b8c7', subject: 'Round the ledger totals' },
      ]),
    );
  });

  it('leaves the online copy unread while the branch is level with it', async () => {
    renderHook(() => useSessionBranchSync({ session }));
    await waitFor(() => expect(observationOf()).toBeDefined());

    expect(storySpies.tauriInvoke).not.toHaveBeenCalledWith(
      'history_origin_ahead',
      expect.anything(),
    );
    expect(readOnlyOnline({ mountId: mount.mountId, branch: RENAMED })).toBeNull();
  });

  it('tells the user when the online copy could not be read', async () => {
    stubStoryInvoke({
      worktree_status: statusOf({ ahead: 2, behind: 1 }),
      history_origin_ahead: () => {
        throw new Error('offline');
      },
      worktree_branch_holder: null,
    });

    renderHook(() => useSessionBranchSync({ session }));

    await waitFor(() =>
      expect(store.getState().notifications).toEqual([
        expect.objectContaining({ title: "Couldn't check origin", severity: 'warning' }),
      ]),
    );
  });
});
