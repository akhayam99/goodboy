import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type SessionId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import type { StorageFolder } from '../storage/types';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../features/budget/budget', async () =>
  (await import('../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../features/worktree/worktree', async () =>
  (await import('../../storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../storyHarness')).repoModuleMock(),
);
vi.mock('../../../features/plans/plans', async () =>
  (await import('../../storyHarness')).plansModuleMock(),
);

const workspace = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});

const DAY = 24 * 60 * 60 * 1000;
const REPO = '/repos/ledger-core';
const WORKTREE_PATH = `${REPO}/.goodboy/worktrees/rounding-drift`;
const RECEIPT = {
  trashDir: '/trash/goodboy-worktree-rounding-drift',
  adminName: 'rounding-drift',
  bytes: 4096,
};
const SCRATCH_PATH = '/data/scratch/orphan-session';
const SNAPSHOT_PATHS = ['/data/data.db.pre-m90-from-m89-1.bak'];

let useAppStore: StoryStore;

const folderOf = (overrides: Partial<StorageFolder> = {}): StorageFolder => ({
  path: WORKTREE_PATH,
  repoRoot: REPO,
  branch: 'goodboy/rounding-drift',
  origin: 'ledger',
  why: 'deleted-session',
  sessionId: null,
  sessionGoal: null,
  mountId: null,
  revision: null,
  ledgerId: 'rounding-drift',
  workspaceId: workspace.id,
  sessionActivityAt: null,
  sizeBytes: 4096,
  sizedAt: Date.now(),
  facts: {
    path: WORKTREE_PATH,
    exists: true,
    isRegistered: true,
    branch: 'goodboy/rounding-drift',
    lastCommitAt: Date.now() - 40 * DAY,
    localOnlyCommits: 0,
    changedFiles: 0,
    changedSample: null,
    reasons: [],
    verdict: 'safe',
  },
  keptAt: null,
  keptUntil: null,
  ...overrides,
});

const candidate = (overrides: Record<string, unknown>) => ({
  id: 'snapshot:data.db.pre-m90',
  kind: 'snapshot',
  name: 'data.db.pre-m90-from-m89-1.bak',
  paths: SNAPSHOT_PATHS,
  bytes: 700,
  modifiedAt: 0,
  reason: 'snapshot-older',
  ...overrides,
});

const calls = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command).map(([, args]) => args);

const loadStorage = vi.fn(async () => undefined);

type Stubs = {
  readonly offered?: ReadonlyArray<ReturnType<typeof candidate>>;
  readonly trash?: unknown;
  readonly trashWorktree?: unknown;
};

const stub = ({ offered = [], trash = [], trashWorktree }: Stubs = {}) =>
  stubStoryInvoke({
    cleanup_scan: { offered, kept: [{ name: 'transcribe-small', bytes: 573 }] },
    cleanup_trash: trash,
    cleanup_restore: [{ status: 'restored', path: SNAPSHOT_PATHS[0] }],
    worktree_cleanup_trash: trashWorktree ?? { kind: 'trashed', receipt: RECEIPT },
    worktree_cleanup_restore: { kind: 'restored', path: WORKTREE_PATH },
    worktree_cleanup_discard: null,
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  loadStorage.mockClear();
  await insertWorkspace({ db: await openStorySqlite(), workspace });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    projects: [],
    sessions: [],
    archivedSessions: {},
    ...connectedAnthropicState(),
    storageFolders: [folderOf()],
    storageRoots: [
      {
        repoRoot: REPO,
        projectName: 'ledger-core',
        workspaceId: workspace.id,
        workspaceName: 'Harborline',
        isDisconnected: false,
      },
    ],
    refreshMonitorSnapshot: async () => undefined,
    monitorSnapshot: { listeners: [], processes: [], takenAt: 1, isPlatformSupported: true },
    monitorError: null,
    loadStorage,
  });
  stub();
});

const itemsOf = () => useAppStore.getState();

describe('cleanup list', () => {
  it('lists only what is safe to move and names each reason', async () => {
    stub({
      offered: [
        candidate({}),
        candidate({
          id: 'scratch:orphan-session',
          kind: 'scratch',
          name: 'orphan-session',
          paths: [SCRATCH_PATH],
          reason: 'scratch',
        }),
      ],
    });
    await useAppStore.getState().loadCleanup();

    const state = itemsOf();
    expect(state.cleanupStatus).toBe('ready');
    expect(state.cleanupFiles.map(({ id, label }) => [id, label])).toEqual([
      ['snapshot:data.db.pre-m90', 'Older copy before a migration data.db.pre-m90-from-m89-1.bak'],
      ['scratch:orphan-session', 'Scratch of a deleted session'],
    ]);
    expect(state.cleanupKept).toEqual([{ name: 'transcribe-small', bytes: 573 }]);
  });

  it('keeps a worktree with unpushed commits, changes, a terminal or a live session out of the list', async () => {
    const unpushed = folderOf({
      path: `${REPO}/.goodboy/worktrees/unpushed`,
      facts: { ...folderOf().facts!, localOnlyCommits: 2 },
    });
    const dirty = folderOf({
      path: `${REPO}/.goodboy/worktrees/dirty`,
      facts: { ...folderOf().facts!, verdict: 'dirty', changedFiles: 3 },
    });
    const inUse = folderOf({
      path: `${REPO}/.goodboy/worktrees/in-use`,
      origin: 'in-use',
      sessionId: brandId<SessionId>({ value: 'live-session' }),
    });
    useAppStore.setState({ storageFolders: [unpushed, dirty, inUse, folderOf()] });
    await useAppStore.getState().loadCleanup();

    const { cleanupItemsOf } = await import('./cleanupItemsOf');
    const state = itemsOf();
    const items = cleanupItemsOf({
      folders: state.storageFolders,
      roots: state.storageRoots,
      files: state.cleanupFiles,
      mergedMountIds: state.cleanupMergedMountIds,
      terminals: new Map(),
      now: Date.now(),
    });
    expect(items.map((item) => item.id)).toEqual([`worktree:${WORKTREE_PATH}`]);

    const withTerminal = cleanupItemsOf({
      folders: state.storageFolders,
      roots: state.storageRoots,
      files: [],
      mergedMountIds: [],
      terminals: new Map([[WORKTREE_PATH, []]]),
      now: Date.now(),
    });
    expect(withTerminal).toEqual([]);
  });
});

describe('cleaning a worktree', () => {
  const run = async () => {
    await useAppStore.getState().loadCleanup();
    await useAppStore.getState().runCleanup({ ids: [`worktree:${WORKTREE_PATH}`] });
  };

  it('copies the folder to the Trash, removes it from git, and Undo registers it again', async () => {
    await run();

    expect(calls('worktree_cleanup_trash')).toEqual([{ repoPath: REPO, path: WORKTREE_PATH }]);
    expect(storySpies.removeWorktreeFolder).toHaveBeenCalledTimes(1);
    const done = itemsOf().cleanupDone;
    expect(done?.entries.map((entry) => entry.id)).toEqual([`worktree:${WORKTREE_PATH}`]);

    await useAppStore.getState().undoCleanup();

    expect(calls('worktree_cleanup_restore')).toEqual([
      { repoPath: REPO, path: WORKTREE_PATH, branch: 'goodboy/rounding-drift', receipt: RECEIPT },
    ]);
    expect(itemsOf().cleanupDone).toMatchObject({
      entries: [],
      restoredCount: 1,
      undoFailures: [],
    });
  });

  it('leaves the folder alone, says why, and removes it on Retry once it is free', async () => {
    stub({ trashWorktree: { kind: 'refused', reason: 'unpushed-commits' } });
    await run();

    expect(storySpies.removeWorktreeFolder).not.toHaveBeenCalled();
    expect(itemsOf().cleanupFailures[`worktree:${WORKTREE_PATH}`]?.message).toBe(
      'It has commits that are not pushed, so it stayed',
    );
    expect(itemsOf().cleanupDone).toBeNull();

    stub();
    await useAppStore.getState().runCleanup({ ids: [`worktree:${WORKTREE_PATH}`] });

    expect(itemsOf().cleanupFailures).toEqual({});
    expect(itemsOf().cleanupDone?.entries).toHaveLength(1);
  });

  it('throws the Trash copy away when git cannot remove the folder', async () => {
    storySpies.removeWorktreeFolder.mockRejectedValueOnce(new Error('git refused'));
    await run();

    expect(calls('worktree_cleanup_discard')).toEqual([{ receipt: RECEIPT }]);
    expect(itemsOf().cleanupFailures[`worktree:${WORKTREE_PATH}`]).toBeDefined();
    expect(itemsOf().cleanupDone).toBeNull();
  });

  it('refuses while a process still runs in the folder', async () => {
    useAppStore.setState({
      monitorSnapshot: {
        listeners: [],
        processes: [
          {
            pid: 10,
            ppid: 1,
            pgid: 10,
            name: 'vite',
            cwd: WORKTREE_PATH,
            startedAt: 1,
            cpuPercent: 0,
            rssBytes: 1,
            uid: 501,
            argsMasked: 'vite',
          },
        ],
        takenAt: 1,
        isPlatformSupported: true,
      },
    });
    await run();

    expect(storySpies.removeWorktreeFolder).not.toHaveBeenCalled();
    expect(calls('worktree_cleanup_discard')).toHaveLength(1);
    expect(itemsOf().cleanupDone).toBeNull();
  });
});

describe('cleaning files', () => {
  const ID = 'snapshot:data.db.pre-m90';
  const offered = [candidate({})];

  it('moves a snapshot to the Trash and Undo brings it back', async () => {
    stub({
      offered,
      trash: [
        { status: 'moved', id: ID, moves: [{ from: SNAPSHOT_PATHS[0], to: '/trash/a.bak' }] },
      ],
    });
    await useAppStore.getState().loadCleanup();
    await useAppStore.getState().runCleanup({ ids: [ID] });

    expect(calls('cleanup_trash')).toEqual([{ request: { ids: [ID], protectedSessionIds: [] } }]);
    expect(itemsOf().cleanupDone?.entries.map((entry) => entry.id)).toEqual([ID]);

    await useAppStore.getState().undoCleanup();

    expect(calls('cleanup_restore')).toEqual([
      { request: { moves: [{ from: SNAPSHOT_PATHS[0], to: '/trash/a.bak' }] } },
    ]);
    expect(itemsOf().cleanupDone?.restoredCount).toBe(1);
  });

  it('lists what moved and what stayed after a half way failure, and Retry finishes it', async () => {
    const two = candidate({
      paths: ['/data/data.dev.db', '/data/data.dev.db-wal'],
      id: 'dev-copy:data.dev.db',
      kind: 'dev-copy',
      name: 'data.dev.db',
      reason: 'dev-copy',
    });
    stub({
      offered: [two],
      trash: [
        {
          status: 'failed',
          id: two.id,
          message: 'Permission denied',
          moved: [{ from: '/data/data.dev.db', to: '/trash/data.dev.db' }],
          stayed: ['/data/data.dev.db-wal'],
        },
      ],
    });
    await useAppStore.getState().loadCleanup();
    await useAppStore.getState().runCleanup({ ids: [two.id] });

    expect(itemsOf().cleanupFailures[two.id]).toEqual({
      message: 'Permission denied',
      moved: ['data.dev.db'],
      stayed: ['data.dev.db-wal'],
    });
    expect(itemsOf().cleanupDone?.entries).toHaveLength(1);

    stub({
      offered: [two],
      trash: [
        {
          status: 'moved',
          id: two.id,
          moves: [{ from: '/data/data.dev.db-wal', to: '/trash/wal' }],
        },
      ],
    });
    await useAppStore.getState().runCleanup({ ids: [two.id] });

    expect(itemsOf().cleanupFailures).toEqual({});
    expect(itemsOf().cleanupDone?.entries).toHaveLength(2);
  });

  it('sends only ids the list offers to the Trash', async () => {
    stub({ offered, trash: [] });
    await useAppStore.getState().loadCleanup();
    await useAppStore.getState().runCleanup({ ids: ['snapshot:data.db', 'scratch:live-session'] });

    expect(calls('cleanup_trash')).toEqual([]);
    expect(calls('worktree_cleanup_trash')).toEqual([]);
    expect(itemsOf().cleanupDone).toBeNull();
  });

  it('reports a refusal from the disk and leaves the item listed', async () => {
    stub({ offered, trash: [{ status: 'refused', id: ID, reason: 'not-offered' }] });
    await useAppStore.getState().loadCleanup();
    await useAppStore.getState().runCleanup({ ids: [ID] });

    expect(itemsOf().cleanupFailures[ID]?.message).toBe(
      'Goodboy no longer offers it, so it stayed',
    );
    expect(itemsOf().cleanupDone).toBeNull();
  });

  it('moves nothing while a process runs in the folder', async () => {
    const scratch = candidate({
      id: 'scratch:orphan-session',
      kind: 'scratch',
      name: 'orphan-session',
      paths: [SCRATCH_PATH],
      reason: 'scratch',
    });
    stub({ offered: [scratch] });
    await useAppStore.getState().loadCleanup();
    useAppStore.setState({
      monitorSnapshot: {
        listeners: [],
        processes: [
          {
            pid: 11,
            ppid: 1,
            pgid: 11,
            name: 'sqlite3',
            cwd: `${SCRATCH_PATH}/work`,
            startedAt: 1,
            cpuPercent: 0,
            rssBytes: 1,
            uid: 501,
            argsMasked: 'sqlite3',
          },
        ],
        takenAt: 1,
        isPlatformSupported: true,
      },
    });
    await useAppStore.getState().runCleanup({ ids: [scratch.id] });

    expect(calls('cleanup_trash')).toEqual([]);
    expect(itemsOf().cleanupFailures[scratch.id]).toBeDefined();
  });
});

describe('archiving a session', () => {
  it('moves the scratch of that session to the Trash', async () => {
    const sessionId = brandId<SessionId>({ value: 'archived-session' });
    stub({ trash: [{ status: 'moved', id: `scratch:${sessionId}`, moves: [] }] });
    await useAppStore.getState().trashSessionScratch({ sessionId });

    expect(calls('cleanup_trash')).toEqual([
      { request: { ids: [`scratch:${sessionId}`], protectedSessionIds: [] } },
    ]);
  });

  it('reports a scratch folder that could not move', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    const sessionId = brandId<SessionId>({ value: 'archived-session' });
    stub({
      trash: [
        {
          status: 'failed',
          id: `scratch:${sessionId}`,
          message: 'Disk is full',
          moved: [],
          stayed: [],
        },
      ],
    });
    await useAppStore.getState().trashSessionScratch({ sessionId });

    expect(reportError).toHaveBeenCalledTimes(1);
  });
});
