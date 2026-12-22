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
    render(<CleanupSection />);

    const snapshots = await screen.findByRole('group', { name: 'Safety copies' });
    within(snapshots).getByText('The newer copy is enough to roll back');
    within(snapshots).getByText('707 MB');
    within(rowOf({ label: 'Kept' })).getByText('Transcription model');
  });

  it('moves only the rows that stay ticked to the Trash', async () => {
    stub({
      trash: [{ status: 'moved', id: SNAPSHOT_ID, moves: [SNAPSHOT_MOVE] }],
    });
    render(<CleanupSection />);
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
    render(<CleanupSection />);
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
    render(<CleanupSection />);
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
    render(<CleanupSection />);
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
    const page = render(<CleanupSection />);
    await screen.findByRole('group', { name: 'Safety copies' });

    fireEvent.click(screen.getByRole('button', { name: /^Clean 1 item/ }));

    await screen.findByText('Cleaning 3 of 8');
    page.unmount();
    render(<CleanupSection />);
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
    render(<CleanupSection />);
    await screen.findByRole('group', { name: 'Safety copies' });
    fireEvent.click(screen.getByRole('button', { name: /^Clean 1 item/ }));

    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(invokes('cleanup_restore')).toEqual([{ request: { moves: [SNAPSHOT_MOVE] } }]),
    );
    await screen.findByText('Put 1 item back.');
  });

  it('says so when nothing is left to clean', async () => {
    stub({ offered: [] });
    render(<CleanupSection />);

    await screen.findByText(/Nothing to clean/);
  });
});
