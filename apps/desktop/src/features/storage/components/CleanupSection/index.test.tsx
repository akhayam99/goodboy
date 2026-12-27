// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type MountId } from '@goodboy/types';
import type { StorageFolder } from '../../../../store/slices/storage/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { CleanupSection } from '.';

const HARBORLINE = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const MB = 1024 ** 2;
const SNAPSHOT_ID = 'snapshot:data.db.pre-m90';
const DEV_COPY_ID = 'dev-copy:data.northwind.db';
const SNAPSHOT_MOVE = { from: '/data/data.db.pre-m90.bak', to: '/trash/data.db.pre-m90.bak' };

const snapshot = {
  id: SNAPSHOT_ID,
  kind: 'snapshot',
  name: 'data.db.pre-m90.bak',
  paths: [SNAPSHOT_MOVE.from],
  bytes: 707 * MB,
  modifiedAt: 0,
  reason: 'snapshot-older',
};

const devCopy = {
  id: DEV_COPY_ID,
  kind: 'dev-copy',
  name: 'data.northwind.db',
  paths: ['/data/data.northwind.db'],
  bytes: 88 * MB,
  modifiedAt: 0,
  reason: 'dev-copy',
};

const MERGED_MOUNT_ID = brandId<MountId>({ value: 'mount-merged' });

type FolderParams = Pick<StorageFolder, 'origin' | 'why'> & Partial<StorageFolder>;

const folderOf = ({ origin, why, ...rest }: FolderParams): StorageFolder => {
  const path = `/data/worktrees/${origin}`;
  return {
    path,
    repoRoot: '/repos/ledger-core',
    branch: `hl/${origin}`,
    origin,
    why,
    sessionId: null,
    sessionGoal: null,
    mountId: null,
    revision: null,
    ledgerId: null,
    workspaceId: HARBORLINE.id,
    sessionActivityAt: null,
    sizeBytes: 4 * MB,
    sizedAt: 0,
    facts: {
      path,
      exists: true,
      isRegistered: true,
      branch: `hl/${origin}`,
      lastCommitAt: 0,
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
    ...rest,
  };
};

const ARCHIVED_FOLDER = folderOf({ origin: 'archived', why: 'archived-session' });
const MERGED_FOLDER = folderOf({
  origin: 'in-use',
  why: 'active-session',
  mountId: MERGED_MOUNT_ID,
});

const WHOLE_MAC = { kind: 'all' } as const;

let useAppStore: StoryStore;

const invokes = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter(([name]) => String(name) === command)
    .map(([, args]) => args);

type StubParams = {
  readonly offered?: ReadonlyArray<typeof snapshot>;
  readonly trash?: ReadonlyArray<unknown>;
};

const stub = ({ offered = [snapshot, devCopy], trash = [] }: StubParams = {}) =>
  stubStoryInvoke({
    cleanup_scan: { offered, kept: [{ name: 'transcribe', bytes: 573 * MB }] },
    cleanup_trash: trash,
    cleanup_restore: [{ status: 'restored', path: SNAPSHOT_MOVE.from }],
  });

const rowOf = ({ label }: { readonly label: string }) => screen.getByRole('group', { name: label });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await insertWorkspace({ db: await openStorySqlite(), workspace: HARBORLINE });
  useAppStore.setState({
    workspaces: [HARBORLINE],
    currentWorkspaceId: HARBORLINE.id,
    storageFolders: [],
    storageRoots: [],
    refreshMonitorSnapshot: async () => undefined,
    monitorSnapshot: { listeners: [], processes: [], takenAt: 1, isPlatformSupported: true },
    monitorError: null,
    loadStorage: async () => undefined,
  });
  stub();
});

afterEach(cleanup);

describe('CleanupSection', () => {
  it('lists each leftover with its reason and size, and keeps the models apart', async () => {
    render(<CleanupSection scope={WHOLE_MAC} />);

    const snapshots = await screen.findByRole('group', { name: 'Safety copies' });
    within(snapshots).getByText('The newer copy is enough to roll back');
    within(snapshots).getByText('707 MB');
    within(rowOf({ label: 'Kept' })).getByText('Transcription model');
  });

  it('moves only the rows that stay ticked to the Trash', async () => {
    stub({
      trash: [{ status: 'moved', id: SNAPSHOT_ID, moves: [SNAPSHOT_MOVE] }],
    });
    render(<CleanupSection scope={WHOLE_MAC} />);
    await screen.findByRole('group', { name: 'Test copies' });

    fireEvent.click(screen.getByRole('checkbox', { name: /^Select Dev database/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Clean 1 item/ }));

    await waitFor(() =>
      expect(invokes('cleanup_trash')).toEqual([
        { request: { ids: [SNAPSHOT_ID], protectedSessionIds: [] } },
      ]),
    );
  });

  it('shows a half way failure on its row, and Retry moves that row again', async () => {
    stub({
      offered: [devCopy],
      trash: [
        {
          status: 'failed',
          id: DEV_COPY_ID,
          message: 'Permission denied',
          moved: [{ from: '/data/data.northwind.db', to: '/trash/data.northwind.db' }],
          stayed: ['/data/data.northwind.db-wal'],
        },
      ],
    });
    render(<CleanupSection scope={WHOLE_MAC} />);
    await screen.findByRole('group', { name: 'Test copies' });

    fireEvent.click(screen.getByRole('button', { name: /^Clean 1 item/ }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(
      'Permission denied. Moved: data.northwind.db. Stayed: data.northwind.db-wal.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(invokes('cleanup_trash')).toHaveLength(2));
    expect(invokes('cleanup_trash')[1]).toEqual({
      request: { ids: [DEV_COPY_ID], protectedSessionIds: [] },
    });
  });

  it('disables Retry on a failed row while another row is moving', async () => {
    stub({
      offered: [devCopy],
      trash: [
        {
          status: 'failed',
          id: DEV_COPY_ID,
          message: 'Permission denied',
          moved: [],
          stayed: ['/data/data.northwind.db'],
        },
      ],
    });
    render(<CleanupSection scope={WHOLE_MAC} />);
    await screen.findByRole('group', { name: 'Test copies' });
    fireEvent.click(screen.getByRole('button', { name: /^Clean 1 item/ }));
    await screen.findByRole('alert');

    act(() => {
      useAppStore.setState({ cleanupRunning: { 'snapshot:data.db.pre-m90': true } });
    });

    expect(screen.getByRole('button', { name: 'Retry' }).hasAttribute('disabled')).toBe(true);
  });

  it('does not call a Retry or an Undo in progress a bulk cleaning', async () => {
    stub({ offered: [snapshot] });
    render(<CleanupSection scope={WHOLE_MAC} />);
    await screen.findByRole('group', { name: 'Safety copies' });
    const clean = screen.getByRole('button', { name: /^Clean 1 item/ });

    act(() => {
      useAppStore.setState({
        cleanupRunning: { 'snapshot:other': true },
        cleanupProgress: { isBulk: false, done: 0, total: 1 },
      });
    });
    expect(clean.hasAttribute('disabled')).toBe(true);
    expect(clean.getAttribute('aria-busy')).not.toBe('true');
    expect(screen.queryByText(/^Cleaning/)).toBeNull();

    act(() => {
      useAppStore.setState({
        cleanupRunning: {},
        cleanupProgress: null,
        cleanupDone: { entries: [], isUndoing: true, undoFailures: [], restoredCount: null },
      });
    });
    expect(clean.hasAttribute('disabled')).toBe(true);
    expect(screen.queryByText(/^Cleaning/)).toBeNull();
  });

  it('says Cleaning for its own run, and still says it after leaving the page and coming back', async () => {
    stub({ offered: [snapshot] });
    useAppStore.setState({
      runCleanup: async ({ isBulk = false }) => {
        useAppStore.setState({
          cleanupRunning: { [SNAPSHOT_ID]: true },
          cleanupProgress: { isBulk, done: 2, total: 8 },
        });
      },
    });
    const page = render(<CleanupSection scope={WHOLE_MAC} />);
    await screen.findByRole('group', { name: 'Safety copies' });

    fireEvent.click(screen.getByRole('button', { name: /^Clean 1 item/ }));

    await screen.findByText('Cleaning 3 of 8');
    page.unmount();
    render(<CleanupSection scope={WHOLE_MAC} />);
    await screen.findByText('Cleaning 3 of 8');
    act(() => {
      useAppStore.setState({ cleanupRunning: {}, cleanupProgress: null });
    });
    expect(screen.queryByText(/^Cleaning/)).toBeNull();
  });

  it('puts a cleaned item back on Undo', async () => {
    stub({
      offered: [snapshot],
      trash: [{ status: 'moved', id: SNAPSHOT_ID, moves: [SNAPSHOT_MOVE] }],
    });
    render(<CleanupSection scope={WHOLE_MAC} />);
    await screen.findByRole('group', { name: 'Safety copies' });
    fireEvent.click(screen.getByRole('button', { name: /^Clean 1 item/ }));

    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(invokes('cleanup_restore')).toEqual([{ request: { moves: [SNAPSHOT_MOVE] } }]),
    );
    await screen.findByText('Put 1 item back.');
  });

  it('draws nothing when there is nothing else to clean', async () => {
    stubStoryInvoke({ cleanup_scan: { offered: [], kept: [] } });
    const { container } = render(<CleanupSection scope={WHOLE_MAC} />);

    await waitFor(() => expect(useAppStore.getState().cleanupStatus).not.toBe('idle'));
    expect(container.textContent).toBe('');
  });

  it('leaves the folders the Worktrees list offers to that list', async () => {
    stub({ offered: [snapshot] });
    useAppStore.setState({ storageFolders: [ARCHIVED_FOLDER, MERGED_FOLDER] });
    useAppStore.setState({
      cleanupMergedMountIds: [MERGED_MOUNT_ID],
      loadCleanup: async () => undefined,
    });
    render(<CleanupSection scope={WHOLE_MAC} />);

    const folders = await screen.findByRole('group', { name: 'Session folders' });
    within(folders).getByText('Its pull request is merged');
    expect(within(folders).queryByText(/Its session is archived/)).toBeNull();
  });

  it('ticks and cleans nothing outside the picked workspace, and offers the whole Mac', async () => {
    const NORTHWIND = aWorkspace({ name: 'Northwind', slug: 'northwind' });
    const otherMount = brandId<MountId>({ value: 'mount-other' });
    const other = folderOf({
      origin: 'in-use',
      why: 'active-session',
      mountId: otherMount,
      workspaceId: NORTHWIND.id,
      path: '/data/worktrees/northwind',
      branch: 'nw/receipts',
    });
    const runCleanup = vi.fn(async () => undefined);
    stub({ offered: [snapshot] });
    useAppStore.setState({
      workspaces: [HARBORLINE, NORTHWIND],
      storageFolders: [MERGED_FOLDER, other],
      cleanupFiles: [
        {
          id: SNAPSHOT_ID,
          group: 'snapshots',
          label: 'Older copy',
          why: 'The newer copy is enough to roll back',
          bytes: 707 * MB,
          paths: [SNAPSHOT_MOVE.from],
          sessionId: null,
        },
      ],
      cleanupMergedMountIds: [MERGED_MOUNT_ID, otherMount],
      cleanupStatus: 'ready',
      loadCleanup: async () => undefined,
      runCleanup,
    });
    render(<CleanupSection scope={{ kind: 'workspace', id: HARBORLINE.id }} />);

    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /^Clean 1 item in Harborline ·/ }));
    expect(runCleanup).toHaveBeenCalledWith({
      ids: [`worktree:${MERGED_FOLDER.path}`],
      isBulk: true,
    });

    screen.getByText(/^2 more items on this Mac ·/);
    fireEvent.click(screen.getByRole('button', { name: 'Show the whole Mac' }));
    expect(useAppStore.getState().storageScope).toEqual({ kind: 'all' });
  });
});
