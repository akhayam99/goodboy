// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock({
    getDraftHistoryPlan: async () => null,
    markHistoryPlan: async () => undefined,
  }),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { HistoryBackup, MountId, WorktreeStatus } from '@goodboy/types';
import type { HistoryRun } from '../../../../../store/slices/history/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { resetWorktreeStatusCache } from '../../../../../store/runtime/worktreeStatuses/cache';
import { worktreeStatusOf } from '../../../../../test/worktreeStatusOf';
import {
  harborline,
  ledgerCore,
  mountOf,
  sessionOf,
} from '../../../../workspace/testing/sessionColumn';
import { useHistoryRunFlow } from './index';

const session = sessionOf({ goal: 'Reconcile the Harborline ledger export' });
const mount = mountOf({ session, project: ledgerCore });

const IDENTITY = {
  worktreePath: mount.worktreePath,
  branch: mount.branch,
  projectId: ledgerCore.id,
};

const RUN: HistoryRun = {
  sessionId: session.id,
  mountId: mount.mountId,
  origin: 'plan',
  phase: 'applied',
  planId: 'plan-1',
  agentId: null,
  copyPath: null,
  stop: null,
  result: null,
  backupRef: 'refs/goodboy/backups/hl/ledger-export/1',
  remoteSha: 'remote-sha',
  holder: null,
  progress: null,
  applied: null,
  identity: IDENTITY,
  movedHead: null,
  threadShas: [],
  commitCount: null,
  updatedAt: 1,
};

const BACKUP: HistoryBackup = {
  refName: 'refs/b/1',
  sha: 'sha-1',
  subject: 'Export the ledger',
  createdAt: 1,
  isLegacy: false,
};

const statusOf = (): WorktreeStatus => ({ ...worktreeStatusOf({}), head: 'head-sha' });

const commandCalls = ({ command }: { readonly command: string }) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

const restoreArgs = () => commandCalls({ command: 'history_restore' }).map(([, args]) => args);

type StubParams = {
  readonly onRestore?: () => unknown;
};

const stubHistory = ({ onRestore }: StubParams = {}): void => {
  stubStoryInvoke({
    worktree_status: statusOf(),
    history_remote_lease: { kind: 'included', sha: 'remote-sha' },
    history_restore:
      onRestore ?? (() => ({ kind: 'moved', head: 'restored-head', backupRef: 'refs/b/restored' })),
    git_push_with_lease: { kind: 'pushed' },
    worktree_commits: [],
    history_graph: null,
    gh_run: { stdout: '', stderr: '', exitCode: 1 },
  });
};

type SetupParams = {
  readonly hasUpstream?: boolean;
  readonly mountId?: MountId | null;
};

const setup = ({ hasUpstream = true, mountId = mount.mountId }: SetupParams = {}) =>
  renderHook(() => useHistoryRunFlow({ sessionId: session.id, mountId, hasUpstream }));

const flow = (view: ReturnType<typeof setup>) => {
  if (view.result.current === null) {
    throw new Error('no flow');
  }
  return view.result.current;
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resetWorktreeStatusCache();
  stubHistory();
  store.setState({
    workspaces: [harborline],
    currentWorkspaceId: harborline.id,
    projects: [ledgerCore],
    sessions: [session],
    sessionProjectMounts: { [session.id]: [mount] },
    historyRuns: { [mount.mountId]: RUN },
  });
});

afterEach(() => {
  cleanup();
  resetWorktreeStatusCache();
});

describe('useHistoryRunFlow', () => {
  it('has no handlers without a mount', () => {
    const view = setup({ mountId: null });
    expect(view.result.current).toBeNull();
  });

  it('restores a chosen backup and pushes only when the branch has an upstream', async () => {
    const online = setup({ hasUpstream: true });
    await act(async () => {
      flow(online).restoreBackup(BACKUP);
    });
    await waitFor(() => expect(commandCalls({ command: 'git_push_with_lease' })).toHaveLength(1));
    expect(restoreArgs()).toEqual([
      { args: expect.objectContaining({ backupRef: 'refs/b/1', branch: mount.branch }) },
    ]);
    expect(store.getState().historyRuns[mount.mountId]?.phase).toBe('restored');
    cleanup();
    storySpies.tauriInvoke.mockClear();
    stubHistory();

    const local = setup({ hasUpstream: false });
    await act(async () => {
      flow(local).restoreBackup({ ...BACKUP, refName: 'refs/b/2' });
    });
    await waitFor(() => expect(restoreArgs()).toHaveLength(1));
    expect(commandCalls({ command: 'git_push_with_lease' })).toHaveLength(0);
  });

  it('undoes an applied rewrite from its own backup and pushes only after a push', async () => {
    const pushed = setup({ hasUpstream: true });
    await act(async () => {
      flow(pushed).restoreApplied({ ...RUN, phase: 'pushed' });
    });
    await waitFor(() => expect(commandCalls({ command: 'git_push_with_lease' })).toHaveLength(1));
    expect(restoreArgs()).toEqual([
      { args: expect.objectContaining({ backupRef: RUN.backupRef }) },
    ]);
    cleanup();
    storySpies.tauriInvoke.mockClear();
    stubHistory();
    store.setState({ historyRuns: { [mount.mountId]: RUN } });

    const local = setup({ hasUpstream: true });
    await act(async () => {
      flow(local).restoreApplied({ ...RUN, phase: 'applied' });
    });
    await waitFor(() => expect(restoreArgs()).toHaveLength(1));
    expect(commandCalls({ command: 'git_push_with_lease' })).toHaveLength(0);
  });

  it('never restores an applied rewrite that has no backup', async () => {
    const view = setup();
    await act(async () => {
      flow(view).restoreApplied({ ...RUN, backupRef: null });
    });
    expect(restoreArgs()).toHaveLength(0);
    expect(store.getState().historyRuns[mount.mountId]?.phase).toBe('applied');
  });

  it('pushes with the run guard values, then reloads the draft', async () => {
    const view = setup();
    await act(async () => {
      flow(view).push(RUN);
    });
    await waitFor(() => expect(commandCalls({ command: 'history_graph' })).toHaveLength(1));
    expect(commandCalls({ command: 'git_push_with_lease' })).toEqual([
      [
        'git_push_with_lease',
        expect.objectContaining({
          cwd: IDENTITY.worktreePath,
          branch: IDENTITY.branch,
          expectedRemoteSha: 'remote-sha',
        }),
      ],
    ]);
    expect(store.getState().historyDrafts[mount.mountId]?.branch).toBe(mount.branch);
  });

  it('dismisses the run and reloads the draft on refresh', async () => {
    const view = setup();
    await act(async () => {
      flow(view).refresh();
    });
    await waitFor(() => expect(store.getState().historyDrafts[mount.mountId]).toBeDefined());
    act(() => {
      flow(view).dismiss();
    });
    expect(store.getState().historyRuns[mount.mountId]).toBeUndefined();
  });

  it('runs one restore at a time', async () => {
    const gate = { release: (): void => undefined };
    const held = new Promise<unknown>((resolve) => {
      gate.release = () =>
        resolve({ kind: 'moved', head: 'restored-head', backupRef: 'refs/b/restored' });
    });
    stubHistory({ onRestore: () => held });
    const view = setup({ hasUpstream: false });

    await act(async () => {
      flow(view).restoreBackup(BACKUP);
      flow(view).restoreApplied(RUN);
    });
    await waitFor(() => expect(restoreArgs()).toHaveLength(1));
    await act(async () => {
      gate.release();
    });

    expect(restoreArgs()).toHaveLength(1);
    await waitFor(() =>
      expect(store.getState().historyRuns[mount.mountId]?.phase).toBe('restored'),
    );
  });

  it('tells the user when a restore fails', async () => {
    stubHistory({
      onRestore: () => {
        throw new Error('the backup is gone');
      },
    });
    const view = setup({ hasUpstream: false });

    await act(async () => {
      flow(view).restoreBackup(BACKUP);
    });

    await waitFor(() => expect(store.getState().historyRuns[mount.mountId]?.phase).toBe('stopped'));
  });
});
