// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { CleanupDone, CleanupFileItem } from '../../../../store/slices/cleanup/types';

const { state } = vi.hoisted((): { state: Record<string, unknown> } => ({ state: {} }));

vi.mock('../../../../store', () => ({
  useAppStore: Object.assign(<T,>(selector: (s: typeof state) => T) => selector(state), {
    subscribe: () => () => undefined,
    getState: () => state,
  }),
}));

import { CleanupSection } from '.';

const file = (overrides: Partial<CleanupFileItem>): CleanupFileItem => ({
  id: 'snapshot:older',
  group: 'snapshots',
  label: 'Older copy before a migration',
  why: 'The newer copy is enough to roll back',
  bytes: 707 * 1024 ** 2,
  paths: ['/data/data.db.pre-m90.bak'],
  sessionId: null,
  ...overrides,
});

const scratch = file({
  id: 'scratch:acme-ledger',
  group: 'scratch',
  label: 'Scratch of a deleted session',
  why: 'No session reads it',
  bytes: 88 * 1024 ** 2,
});

const done: CleanupDone = {
  entries: [
    {
      id: 'snapshot:older',
      label: 'Older copy',
      bytes: 1024,
      restore: { kind: 'files', moves: [] },
    },
  ],
  isUndoing: false,
  undoFailures: [],
  restoredCount: null,
};

const runCleanup = vi.fn(async () => undefined);
const undoCleanup = vi.fn(async () => undefined);
beforeEach(() => {
  Object.assign(state, {
    storageFolders: [],
    storageRoots: [],
    terminalTabs: {},
    cleanupFiles: [file({}), scratch],
    cleanupKept: [{ name: 'transcribe', bytes: 573 * 1024 ** 2 }],
    cleanupMergedMountIds: [],
    cleanupStatus: 'ready',
    cleanupUnticked: {},
    cleanupRunning: {},
    cleanupFailures: {},
    cleanupDone: null,
    storageFocus: null,
    focusStorage: vi.fn(),
    loadCleanup: vi.fn(async () => undefined),
    runCleanup,
    undoCleanup,
    dismissCleanupDone: vi.fn(),
    toggleCleanupItem: vi.fn(),
    reportError: vi.fn(async () => undefined),
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('CleanupSection', () => {
  it('lists each leftover with its reason and size, and keeps the models apart', () => {
    render(<CleanupSection />);

    const snapshots = screen.getByRole('group', { name: 'Database snapshots' });
    expect(within(snapshots).getByText('The newer copy is enough to roll back')).toBeTruthy();
    expect(within(snapshots).getByText('707 MB')).toBeTruthy();
    expect(
      within(screen.getByRole('group', { name: 'Kept' })).getByText('Transcription model'),
    ).toBeTruthy();
  });

  it('cleans only the rows that stay ticked', () => {
    state.cleanupUnticked = { 'scratch:acme-ledger': true };
    render(<CleanupSection />);

    fireEvent.click(screen.getByRole('button', { name: /^Clean 1 item/ }));

    expect(runCleanup).toHaveBeenCalledWith({ ids: ['snapshot:older'] });
  });

  it('shows a failure on its row with a Retry that cleans that row again', () => {
    state.cleanupFailures = {
      'scratch:acme-ledger': { message: 'Permission denied', moved: ['a'], stayed: ['b'] },
    };
    render(<CleanupSection />);

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Permission denied');
    expect(alert.textContent).toContain('Moved: a.');
    expect(alert.textContent).toContain('Stayed: b.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(runCleanup).toHaveBeenCalledWith({ ids: ['scratch:acme-ledger'] });
  });

  it('offers Undo once something was cleaned', () => {
    state.cleanupDone = done;
    render(<CleanupSection />);

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(undoCleanup).toHaveBeenCalledTimes(1);
  });

  it('says so when nothing is left to clean', () => {
    state.cleanupFiles = [];
    render(<CleanupSection />);

    expect(screen.getByText(/No leftover to clean/)).toBeTruthy();
  });
});
