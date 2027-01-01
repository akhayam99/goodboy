import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertWorkspace } from '@goodboy/db';
import { seedWorkWorld, WORK_SEED_WORKSPACE } from '@goodboy/db/test-helpers/auto-work-seeds';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import { aProject, aSession, nextWorkspaceId, TEST_NOW } from '@goodboy/types/testing';
import { aMountView } from '../../../features/session/testing/aMountView';
import type { StorageFolder } from '../storage/types';
import { withMountsReserved } from '../../runtime/auto/mountGuard/withMountsReserved';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  injectDbFault,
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
    ignoredFiles: 0,
    ignoredSample: null,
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
  readonly discard?: unknown;
  readonly restore?: unknown;
};

const stub = ({ offered = [], trash = [], trashWorktree, discard, restore }: Stubs = {}) =>
  stubStoryInvoke({
    cleanup_scan: { offered, kept: [{ name: 'transcribe-small', bytes: 573 }] },
    cleanup_trash: trash,
    cleanup_restore: restore ?? [{ status: 'restored', path: SNAPSHOT_PATHS[0] }],
    worktree_cleanup_trash: trashWorktree ?? { kind: 'trashed', receipt: RECEIPT },
    worktree_cleanup_restore: { kind: 'restored', path: WORKTREE_PATH },
    worktree_cleanup_discard: discard ?? { kind: 'discarded' },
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

  it('keeps a worktree with unpushed commits, changes, a terminal, a live session or a project of before out of the list', async () => {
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
    const former = folderOf({
      path: `${REPO}/.goodboy/worktrees/former`,
      facts: { ...folderOf().facts!, reasons: ['used-by-removed-project'] },
    });
    useAppStore.setState({ storageFolders: [unpushed, dirty, inUse, former, folderOf()] });
    await useAppStore.getState().loadCleanup();

    const { cleanupItemsOf } = await import('./cleanupItemsOf');
    const state = itemsOf();
    const items = cleanupItemsOf({
      folders: state.storageFolders,
      roots: state.storageRoots,
      files: state.cleanupFiles,
      mergedMountIds: state.cleanupMergedMountIds,
      terminals: new Map(),
      snapshot: null,
      now: Date.now(),
    });
    expect(items.map((item) => item.id)).toEqual([`worktree:${WORKTREE_PATH}`]);

    const withTerminal = cleanupItemsOf({
      folders: state.storageFolders,
      roots: state.storageRoots,
      files: [],
      mergedMountIds: [],
      terminals: new Map([[WORKTREE_PATH, []]]),
      snapshot: null,
      now: Date.now(),
    });
    expect(withTerminal).toEqual([]);
    const withProcess = cleanupItemsOf({
      folders: state.storageFolders,
      roots: state.storageRoots,
      files: [],
      mergedMountIds: [],
      terminals: new Map(),
      snapshot: {
        listeners: [],
        processes: [
          {
            pid: 11,
            ppid: 1,
            pgid: 11,
            name: 'node',
            cwd: `${WORKTREE_PATH}/server`,
            startedAt: 1,
            cpuPercent: 0,
            rssBytes: 1,
            uid: 501,
            argsMasked: 'node server.js',
          },
        ],
        takenAt: 1,
        isPlatformSupported: true,
      },
      now: Date.now(),
    });
    expect(withProcess).toEqual([]);
  });
});

describe('cleaning a worktree', () => {
  const run = async () => {
    await useAppStore.getState().loadCleanup();
    await useAppStore.getState().runCleanup({ ids: [`worktree:${WORKTREE_PATH}`] });
  };

  it('counts the rows while it works and clears the count at the end', async () => {
    const seen: Array<unknown> = [];
    const stop = useAppStore.subscribe((state) => seen.push(state.cleanupProgress));

    await run();
    stop();

    expect(seen).toContainEqual({ isBulk: false, done: 0, total: 1 });
    expect(seen).toContainEqual({ isBulk: false, done: 1, total: 1 });
    expect(useAppStore.getState().cleanupProgress).toBeNull();
  });

  it('shows no count while the file leftovers of the same batch move', async () => {
    const snapshotId = 'snapshot:data.db.pre-m90';
    stub({
      offered: [candidate({})],
      trash: [
        {
          status: 'moved',
          id: snapshotId,
          moves: [{ from: SNAPSHOT_PATHS[0], to: '/trash/a.bak' }],
        },
      ],
    });
    await useAppStore.getState().loadCleanup();
    const seen: Array<{ progress: unknown; isSettled: boolean }> = [];
    const stop = useAppStore.subscribe((state) =>
      seen.push({ progress: state.cleanupProgress, isSettled: state.cleanupDone !== null }),
    );

    await useAppStore
      .getState()
      .runCleanup({ ids: [`worktree:${WORKTREE_PATH}`, snapshotId], isBulk: true });
    stop();

    const whileRunning = seen.filter((entry) => !entry.isSettled);
    expect(whileRunning[0]?.progress).toEqual({ isBulk: true, done: 0, total: 1 });
    expect(whileRunning.at(-1)?.progress).toEqual({ isBulk: true, done: 0, total: null });
  });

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

    expect(calls('worktree_cleanup_discard')).toEqual([{ receipt: RECEIPT, path: WORKTREE_PATH }]);
    expect(itemsOf().cleanupFailures[`worktree:${WORKTREE_PATH}`]).toBeDefined();
    expect(itemsOf().cleanupDone).toBeNull();
  });

  it('starts no cleanup while an Undo runs, and no Undo while a cleanup runs', async () => {
    await useAppStore.getState().loadCleanup();
    useAppStore.setState({
      cleanupDone: { entries: [], isUndoing: true, undoFailures: [], restoredCount: null },
    });
    await useAppStore.getState().runCleanup({ ids: [`worktree:${WORKTREE_PATH}`] });

    expect(calls('worktree_cleanup_trash')).toEqual([]);

    useAppStore.setState({ cleanupDone: null });
    await run();
    useAppStore.setState({ cleanupRunning: { 'snapshot:data.db.pre-m90': true } });
    await useAppStore.getState().undoCleanup();

    expect(calls('worktree_cleanup_restore')).toEqual([]);
    expect(itemsOf().cleanupDone?.entries).toHaveLength(1);
  });

  it('starts no second cleanup while a batch is moving and leaves its progress alone', async () => {
    await useAppStore.getState().loadCleanup();
    useAppStore.setState({
      cleanupRunning: { 'snapshot:data.db.pre-m90': true },
      cleanupProgress: { isBulk: true, done: 1, total: 3 },
    });
    await useAppStore.getState().runCleanup({ ids: [`worktree:${WORKTREE_PATH}`] });

    expect(calls('worktree_cleanup_trash')).toEqual([]);
    expect(itemsOf().cleanupProgress).toEqual({ isBulk: true, done: 1, total: 3 });
    expect(itemsOf().cleanupRunning).toEqual({ 'snapshot:data.db.pre-m90': true });
  });

  it('keeps Undo for a removed worktree when its proposal cannot be settled', async () => {
    useAppStore.setState({
      storageFolders: [
        folderOf({
          sessionId: brandId<SessionId>({ value: 'ses-ledger' }),
          mountId: brandId<MountId>({ value: 'mnt-ledger' }),
        }),
      ],
    });
    injectDbFault({ match: /mount_operations/i });
    await run();

    expect(itemsOf().cleanupRunning).toEqual({});
    expect(itemsOf().cleanupDone?.entries.map((entry) => entry.id)).toEqual([
      `worktree:${WORKTREE_PATH}`,
    ]);
  });

  it('keeps the Trash copy and says so when the folder is already gone', async () => {
    stub({ discard: { kind: 'kept-original-gone' } });
    storySpies.removeWorktreeFolder.mockRejectedValueOnce(new Error('database is locked'));
    await run();

    expect(calls('worktree_cleanup_discard')).toEqual([{ receipt: RECEIPT, path: WORKTREE_PATH }]);
    expect(itemsOf().cleanupFailures[`worktree:${WORKTREE_PATH}`]?.message).toBe(
      'Part of it may be gone, and a full copy is in the Trash',
    );
  });

  it('never offers or copies a folder while a process runs in it', async () => {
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

    expect(calls('worktree_cleanup_trash')).toEqual([]);
    expect(storySpies.removeWorktreeFolder).not.toHaveBeenCalled();
    expect(itemsOf().cleanupDone).toBeNull();
  });
});

describe('a merged folder a live Lead holds', () => {
  const SESSION = 'session-ledger-core';
  const MOUNT = 'mount-a';
  const ITEM = `worktree:${WORKTREE_PATH}`;

  type SeedParams = {
    readonly delegatedMountIds: ReadonlyArray<string>;
  };

  const seed = async ({ delegatedMountIds }: SeedParams) => {
    const db = await openStorySqlite();
    await seedWorkWorld({
      db,
      sessions: [
        {
          id: SESSION,
          workspaceId: WORK_SEED_WORKSPACE,
          goal: 'ship ledger-core',
          mounts: [{ id: MOUNT, branch: 'goodboy/rounding-drift' }],
          treeId: 'tree-a',
          rootAgentId: 'agent-root-a',
          primaryMountId: MOUNT,
          delegatedMountIds,
        },
      ],
    });
    await db.execute("UPDATE auto_trees SET phase = 'waiting'");
    const sessionId = brandId<SessionId>({ value: SESSION });
    const mount = aMountView({
      key: 'a',
      sessionId,
      projectId: aProject().id,
      projectName: 'ledger-core',
      branch: 'goodboy/rounding-drift',
    });
    useAppStore.setState({
      sessions: [aSession({ id: sessionId, workspaceId: workspace.id })],
      sessionMounts: { [SESSION]: [mount] },
      mountPrLinks: {
        [MOUNT]: {
          id: 'link-7',
          mountId: mount.id,
          provider: 'github',
          host: 'github.com',
          repoSlug: 'acme/ledger-core',
          prNumber: 7,
          headBranch: 'goodboy/rounding-drift',
          baseBranch: 'main',
          url: 'https://github.com/acme/ledger-core/pull/7',
          state: 'merged',
          snapshot: null,
          lastObservedAt: TEST_NOW,
          createdAt: TEST_NOW,
          updatedAt: TEST_NOW,
        },
      },
      storageFolders: [
        folderOf({
          origin: 'in-use',
          sessionId: brandId<SessionId>({ value: SESSION }),
          mountId: brandId<MountId>({ value: MOUNT }),
        }),
      ],
    });
  };

  it('is offered when the Lead only talked, whatever its primary mount says', async () => {
    await seed({ delegatedMountIds: [] });
    await useAppStore.getState().loadCleanup();

    expect(itemsOf().cleanupMergedMountIds).toEqual([MOUNT]);
  });

  it('is never offered, and never copied to the Trash, between two delegations', async () => {
    await seed({ delegatedMountIds: [MOUNT] });
    await useAppStore.getState().loadCleanup();

    expect(itemsOf().cleanupMergedMountIds).toEqual([]);

    useAppStore.setState({ cleanupMergedMountIds: [MOUNT] });
    await useAppStore.getState().runCleanup({ ids: [ITEM] });

    expect(calls('worktree_cleanup_trash')).toEqual([]);
    expect(storySpies.removeWorktreeFolder).not.toHaveBeenCalled();
    expect(itemsOf().cleanupFailures[ITEM]?.message).toBe('A Lead is working on it, so it stayed');
  });
});

describe('a mounted folder under one reservation', () => {
  const SESSION = 'session-ledger-core';
  const MOUNT = 'mount-a';
  const ITEM = `worktree:${WORKTREE_PATH}`;

  const seedMounted = async () => {
    const db = await openStorySqlite();
    await seedWorkWorld({
      db,
      sessions: [
        {
          id: SESSION,
          workspaceId: WORK_SEED_WORKSPACE,
          goal: 'ship ledger-core',
          mounts: [{ id: MOUNT, branch: 'goodboy/rounding-drift' }],
          treeId: 'tree-a',
          rootAgentId: 'agent-root-a',
          primaryMountId: MOUNT,
          delegatedMountIds: [],
        },
      ],
    });
    await db.execute("UPDATE auto_trees SET phase = 'waiting'");
    useAppStore.setState({
      storageFolders: [
        folderOf({
          origin: 'ledger',
          sessionId: brandId<SessionId>({ value: SESSION }),
          mountId: brandId<MountId>({ value: MOUNT }),
        }),
      ],
      cleanupMergedMountIds: [MOUNT],
    });
  };

  it('holds the mount from the copy to the removal and finishes without waiting on itself', async () => {
    await seedMounted();
    const order: Array<string> = [];
    let rival: Promise<void> = Promise.resolve();
    stubStoryInvoke({
      cleanup_scan: { offered: [], kept: [] },
      worktree_cleanup_trash: async () => {
        rival = withMountsReserved({
          mountIds: [MOUNT],
          run: async () => {
            order.push('rival');
          },
        });
        for (let turn = 0; turn < 25; turn += 1) {
          await Promise.resolve();
        }
        order.push('copied');
        return { kind: 'trashed', receipt: RECEIPT };
      },
    });

    await useAppStore.getState().runCleanup({ ids: [ITEM] });
    await rival;

    expect(order).toEqual(['copied', 'rival']);
    expect(itemsOf().cleanupDone?.entries.map((entry) => entry.id)).toEqual([ITEM]);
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

  it('retries only the files Undo could not put back', async () => {
    const database = { from: '/data/data.dev.db', to: '/trash/a.db' };
    const wal = { from: '/data/data.dev.db-wal', to: '/trash/a.db-wal' };
    const moves = [database, wal];
    stub({
      offered,
      trash: [{ status: 'moved', id: ID, moves }],
      restore: [
        { status: 'restored', path: database.from },
        { status: 'refused', path: wal.from, reason: 'place-taken' },
      ],
    });
    await useAppStore.getState().loadCleanup();
    await useAppStore.getState().runCleanup({ ids: [ID] });
    await useAppStore.getState().undoCleanup();

    expect(itemsOf().cleanupDone?.undoFailures.map((failure) => failure.message)).toEqual([
      'something already exists in its place',
    ]);

    await useAppStore.getState().undoCleanup();

    expect(calls('cleanup_restore')[1]).toEqual({ request: { moves: [wal] } });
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

  it('cleans on a system that has no list of processes, and shows what it refused', async () => {
    const moves = [{ from: SNAPSHOT_PATHS[0], to: '/data/trash/a.bak' }];
    stub({ offered, trash: [{ status: 'moved', id: ID, moves }] });
    useAppStore.setState({
      monitorSnapshot: { listeners: [], processes: [], takenAt: 1, isPlatformSupported: false },
    });
    await useAppStore.getState().loadCleanup();
    await useAppStore.getState().runCleanup({ ids: [ID] });

    expect(itemsOf().cleanupDone?.entries.map((entry) => entry.id)).toEqual([ID]);

    const message = 'a program is using it, so it stayed. Close that program and try again';
    stub({
      offered,
      trash: [{ status: 'failed', id: ID, message, moved: [], stayed: [SNAPSHOT_PATHS[0]] }],
    });
    await useAppStore.getState().loadCleanup();
    await useAppStore.getState().runCleanup({ ids: [ID] });

    expect(itemsOf().cleanupFailures[ID]?.message).toBe(message);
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
