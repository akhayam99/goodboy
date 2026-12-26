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
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
} from '../../../../store/storyHarness';
import { useSessionDiff } from '.';

const WORKTREE = '/repo/ledger-core';
const SESSION_ID = aSession({ goal: 'Check the ledger diff' }).id;
const REVIEWED_KEY = `goodboy:diff-reviewed:${SESSION_ID}:branch`;

type SectionParams = { readonly path: string; readonly after: string };

const sectionOf = ({ path, after }: SectionParams): string =>
  [
    `diff --git a/${path} b/${path}`,
    'index 1111111..2222222 100644',
    `--- a/${path}`,
    `+++ b/${path}`,
    '@@ -1 +1 @@',
    '-before',
    `+${after}`,
    '',
  ].join('\n');

const entryOf = (path: string) => ({
  path,
  oldPath: null,
  status: 'modified',
  additions: 1,
  deletions: 1,
  isBinary: false,
  isUntracked: false,
});

const ENTRIES = [entryOf('ledger.ts'), entryOf('refunds.ts')];

type GitParams = {
  readonly refunds: string;
  readonly diff?: (patch: string) => unknown;
};

const stubGit = ({ refunds, diff = (patch) => patch }: GitParams): void => {
  const patch = `${sectionOf({ path: 'ledger.ts', after: 'posted' })}${sectionOf({ path: 'refunds.ts', after: refunds })}`;
  stubStoryInvoke({
    worktree_diff_files: ENTRIES,
    worktree_diff: () => diff(patch),
    worktree_diff_file: ({ path }: { readonly path: string }) =>
      sectionOf({ path, after: path === 'refunds.ts' ? refunds : 'posted' }),
    worktree_status: null,
    worktree_commits: [],
  });
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  stubGit({ refunds: 'rounded' });
});

afterEach(() => {
  cleanup();
});

type Opened = { readonly current: ReturnType<typeof useSessionDiff> };

const open = () =>
  renderHook(() => useSessionDiff({ sessionId: SESSION_ID, worktreePath: WORKTREE }));

const stateOf = ({
  result,
  path,
}: {
  readonly result: Opened;
  readonly path: string;
}): string | null => {
  const file = result.current.files.find((candidate) => candidate.path === path);
  return file === undefined ? null : result.current.viewed.stateOf(file);
};

const toggle = ({
  result,
  path,
  isViewed,
}: {
  readonly result: Opened;
  readonly path: string;
  readonly isViewed: boolean;
}): void => {
  const file = result.current.files.find((candidate) => candidate.path === path);
  if (file === undefined) {
    throw new Error(`no file ${path}`);
  }
  act(() => result.current.viewed.onToggle(file, isViewed));
};

const openRead = async () => {
  const opened = open();
  await waitFor(() => expect(opened.result.current.patch).not.toBe(''));
  await waitFor(() => expect(opened.result.current.files).toHaveLength(2));
  return opened;
};

describe('a viewed mark', () => {
  it('goes stale when the content changed and both counts stayed the same', async () => {
    const first = await openRead();
    toggle({ result: first.result, path: 'refunds.ts', isViewed: true });
    expect(stateOf({ result: first.result, path: 'refunds.ts' })).toBe('viewed');
    first.unmount();

    stubGit({ refunds: 'rounded down' });
    const { result } = await openRead();

    expect(stateOf({ result, path: 'refunds.ts' })).toBe('stale');
  });

  it('stays viewed when the same content is read again', async () => {
    const first = await openRead();
    toggle({ result: first.result, path: 'refunds.ts', isViewed: true });
    first.unmount();

    const { result } = await openRead();

    expect(stateOf({ result, path: 'refunds.ts' })).toBe('viewed');
    expect(stateOf({ result, path: 'ledger.ts' })).toBe('none');
  });

  it('is not viewed when it was saved with the counts only', async () => {
    localStorage.setItem(REVIEWED_KEY, JSON.stringify({ 'refunds.ts': 'modified:1:1' }));

    const { result } = await openRead();

    expect(stateOf({ result, path: 'refunds.ts' })).toBe('none');
  });

  it('lists the files before the content is read, and says so on a marked file', async () => {
    const first = await openRead();
    toggle({ result: first.result, path: 'refunds.ts', isViewed: true });
    first.unmount();
    let release = (): void => undefined;
    stubGit({
      refunds: 'rounded',
      diff: (patch) =>
        new Promise<string>((resolve) => {
          release = () => resolve(patch);
        }),
    });

    const { result } = open();
    await waitFor(() => expect(result.current.files).toHaveLength(2));

    expect(result.current.loading).toBe(false);
    expect(stateOf({ result, path: 'refunds.ts' })).toBe('checking');
    expect(stateOf({ result, path: 'ledger.ts' })).toBe('none');

    act(() => release());
    await waitFor(() => expect(stateOf({ result, path: 'refunds.ts' })).toBe('viewed'));
  });

  it('saves a mark made before the content is read as soon as it is', async () => {
    let release = (): void => undefined;
    stubGit({
      refunds: 'rounded',
      diff: (patch) =>
        new Promise<string>((resolve) => {
          release = () => resolve(patch);
        }),
    });
    const { result, unmount } = open();
    await waitFor(() => expect(result.current.files).toHaveLength(2));

    toggle({ result, path: 'refunds.ts', isViewed: true });
    expect(stateOf({ result, path: 'refunds.ts' })).toBe('checking');
    expect(localStorage.getItem(REVIEWED_KEY)).toBeNull();

    act(() => release());
    await waitFor(() => expect(stateOf({ result, path: 'refunds.ts' })).toBe('viewed'));
    unmount();
    stubGit({ refunds: 'rounded' });
    const again = await openRead();
    expect(stateOf({ result: again.result, path: 'refunds.ts' })).toBe('viewed');
  });
});

describe('a change whose whole text could not be read', () => {
  const stubFailingDiff = (): void =>
    stubStoryInvoke({
      worktree_diff_files: ENTRIES,
      worktree_diff: () => Promise.reject(new Error('git ran out of time')),
      worktree_diff_file: ({ path }: { readonly path: string }) =>
        sectionOf({ path, after: path === 'refunds.ts' ? 'rounded' : 'posted' }),
      worktree_status: null,
      worktree_commits: [],
    });

  const openFailed = async () => {
    const opened = open();
    await waitFor(() => expect(opened.result.current.files).toHaveLength(2));
    await waitFor(() => expect(opened.result.current.patchError).toContain('git ran out of time'));
    return opened;
  };

  const load = async ({ result, path }: { readonly result: Opened; readonly path: string }) => {
    act(() => result.current.bodies?.request({ path }));
    await waitFor(() => expect(result.current.bodies?.stateOf({ path })).toBe('loaded'));
  };

  it('keeps the list, says why, and never leaves a mark on checking', async () => {
    const first = await openRead();
    toggle({ result: first.result, path: 'refunds.ts', isViewed: true });
    first.unmount();
    stubFailingDiff();

    const { result } = await openFailed();

    expect(result.current.error).toBeNull();
    expect(result.current.bodies?.patchRead).toBe('failed');
    expect(stateOf({ result, path: 'refunds.ts' })).toBe('unread');

    await load({ result, path: 'refunds.ts' });
    expect(stateOf({ result, path: 'refunds.ts' })).toBe('viewed');
  });

  it('marks a file from its own text, and the mark holds once the whole text is read', async () => {
    stubFailingDiff();
    const { result } = await openFailed();
    await load({ result, path: 'ledger.ts' });

    toggle({ result, path: 'ledger.ts', isViewed: true });
    expect(stateOf({ result, path: 'ledger.ts' })).toBe('viewed');

    stubGit({ refunds: 'rounded' });
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.patchError).toBeNull());
    await waitFor(() => expect(result.current.patch).not.toBe(''));
    expect(stateOf({ result, path: 'ledger.ts' })).toBe('viewed');
  });

  it('uses the list also when the failure came first', async () => {
    let list = (): void => undefined;
    stubStoryInvoke({
      worktree_diff_files: () =>
        new Promise((resolve) => {
          list = () => resolve(ENTRIES);
        }),
      worktree_diff: () => Promise.reject(new Error('git ran out of time')),
      worktree_status: null,
      worktree_commits: [],
    });
    const { result } = open();
    await act(async () => Promise.resolve());
    act(() => list());

    await waitFor(() => expect(result.current.files).toHaveLength(2));
    expect(result.current.error).toBeNull();
    expect(result.current.patchError).toContain('git ran out of time');
  });
});

describe('two windows on the same branch', () => {
  it('keeps the mark of the other window when this one marks another file', async () => {
    const here = await openRead();
    const there = await openRead();

    toggle({ result: there.result, path: 'ledger.ts', isViewed: true });
    toggle({ result: here.result, path: 'refunds.ts', isViewed: true });

    const later = await openRead();
    expect(stateOf({ result: later.result, path: 'ledger.ts' })).toBe('viewed');
    expect(stateOf({ result: later.result, path: 'refunds.ts' })).toBe('viewed');
  });

  it('takes a mark back without touching the ones of the other window', async () => {
    const here = await openRead();
    toggle({ result: here.result, path: 'refunds.ts', isViewed: true });
    const there = await openRead();
    toggle({ result: there.result, path: 'ledger.ts', isViewed: true });

    toggle({ result: here.result, path: 'refunds.ts', isViewed: false });

    const later = await openRead();
    expect(stateOf({ result: later.result, path: 'ledger.ts' })).toBe('viewed');
    expect(stateOf({ result: later.result, path: 'refunds.ts' })).toBe('none');
  });

  it('shows a mark of the other window as soon as it is saved', async () => {
    const here = await openRead();
    const there = await openRead();
    toggle({ result: there.result, path: 'ledger.ts', isViewed: true });

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: REVIEWED_KEY }));
    });

    expect(stateOf({ result: here.result, path: 'ledger.ts' })).toBe('viewed');
  });
});
