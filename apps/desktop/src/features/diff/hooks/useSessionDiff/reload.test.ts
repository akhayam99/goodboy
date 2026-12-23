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

const poll = vi.hoisted(() => ({ run: (): void => undefined }));

vi.mock('../../../../shared/lib/usePoll/startPoll', () => ({
  startPoll: ({ run }: { readonly run: () => void }) => {
    poll.run = run;
    return () => undefined;
  },
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
} from '../../../../store/storyHarness';
import { invokeCommand } from '../../../../shared/lib/invokeCommand';
import { raiseWorktreeFilesChanged } from '../../../../shared/lib/worktreeFiles/raiseWorktreeFilesChanged';
import { useSessionDiff } from '.';

const WORKTREE = '/repo/ledger-core';
const OTHER = '/repo/notify-relay';

type Section = { readonly path: string; readonly after: string };

const patchOf = (sections: ReadonlyArray<Section>): string =>
  sections
    .map(({ path, after }) =>
      [
        `diff --git a/${path} b/${path}`,
        'index 1111111..2222222 100644',
        `--- a/${path}`,
        `+++ b/${path}`,
        '@@ -1 +1 @@',
        '-before',
        `+${after}`,
        '',
      ].join('\n'),
    )
    .join('');

const REFUNDS: Section = { path: 'refunds.ts', after: 'rounded' };
const LEDGER: Section = { path: 'ledger.ts', after: 'posted' };

let patches: Record<string, string> = {};
let reads = 0;
let shouldFailNextRead = false;

const stubGit = (): void => {
  stubStoryInvoke({
    worktree_diff_files: [],
    worktree_diff: ({ worktreePath }: { readonly worktreePath: string }) => {
      reads += 1;
      if (shouldFailNextRead) {
        shouldFailNextRead = false;
        return Promise.reject({ kind: 'io', message: 'the folder is locked' });
      }
      return patches[worktreePath] ?? '';
    },
    worktree_status: null,
    worktree_commits: [],
    worktree_lead_edit_apply: null,
  });
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  patches = { [WORKTREE]: patchOf([REFUNDS, LEDGER]), [OTHER]: patchOf([LEDGER]) };
  reads = 0;
  shouldFailNextRead = false;
  stubGit();
});

afterEach(() => {
  cleanup();
});

const open = (worktreePath: string = WORKTREE) =>
  renderHook(
    ({ path }: { readonly path: string }) =>
      useSessionDiff({ sessionId: null, worktreePath: path }),
    { initialProps: { path: worktreePath } },
  );

const settled = async (result: { readonly current: ReturnType<typeof useSessionDiff> }) => {
  await waitFor(() => expect(result.current.loading).toBe(false));
  await waitFor(() => expect(result.current.files).toHaveLength(2));
};

describe('useSessionDiff follows the files on disk', () => {
  it('shows a fix written to the working tree without a skeleton', async () => {
    const seen: Array<boolean> = [];
    const { result } = renderHook(() => {
      const diff = useSessionDiff({ sessionId: null, worktreePath: WORKTREE });
      seen.push(diff.loading || diff.isRefreshing);
      return diff;
    });
    await settled(result);
    seen.length = 0;
    patches[WORKTREE] = patchOf([{ ...REFUNDS, after: 'rounded to the cent' }, LEDGER]);

    await act(async () => {
      await invokeCommand('worktree_lead_edit_apply', { args: { worktreePath: WORKTREE } });
    });

    await waitFor(() => expect(result.current.patch).toContain('rounded to the cent'));
    expect(seen.every((isBusy) => !isBusy)).toBe(true);
    expect(result.current.error).toBeNull();
    expect(result.current.files).toHaveLength(2);
  });

  it('changes nothing when the patch on disk is the same', async () => {
    const { result } = open();
    await settled(result);
    const before = result.current;
    const readsBefore = reads;

    act(() => raiseWorktreeFilesChanged({ worktreePaths: [WORKTREE] }));
    await waitFor(() => expect(reads).toBeGreaterThan(readsBefore));
    await act(async () => undefined);

    expect(result.current.files).toBe(before.files);
    expect(result.current.patch).toBe(before.patch);
  });

  it('keeps the same file object for a file whose patch did not change', async () => {
    const { result } = open();
    await settled(result);
    const ledgerBefore = result.current.files.find((file) => file.path === 'ledger.ts');
    patches[WORKTREE] = patchOf([{ ...REFUNDS, after: 'rounded up' }, LEDGER]);

    act(() => raiseWorktreeFilesChanged({ worktreePaths: [WORKTREE] }));

    await waitFor(() => expect(result.current.patch).toContain('rounded up'));
    expect(result.current.files.find((file) => file.path === 'ledger.ts')).toBe(ledgerBefore);
  });

  it('keeps the old diff and shows no error when a quiet reload fails', async () => {
    const { result } = open();
    await settled(result);
    const before = result.current.files;
    shouldFailNextRead = true;
    const readsBefore = reads;

    act(() => raiseWorktreeFilesChanged({ worktreePaths: [WORKTREE] }));
    await waitFor(() => expect(reads).toBeGreaterThan(readsBefore));
    await act(async () => undefined);

    expect(result.current.error).toBeNull();
    expect(result.current.files).toBe(before);
  });

  it('drops a late answer that was read before a newer one', async () => {
    const { result } = open();
    await settled(result);
    const slow: { resolve: (patch: string) => void } = { resolve: () => undefined };
    const older = patchOf([{ ...REFUNDS, after: 'older' }, LEDGER]);
    const newer = patchOf([{ ...REFUNDS, after: 'newer' }, LEDGER]);
    let call = 0;
    stubStoryInvoke({
      worktree_diff_files: [],
      worktree_diff: () => {
        call += 1;
        if (call === 1) {
          return new Promise<string>((resolve) => {
            slow.resolve = resolve;
          });
        }
        return newer;
      },
      worktree_status: null,
      worktree_commits: [],
    });

    act(() => raiseWorktreeFilesChanged({ worktreePaths: [WORKTREE] }));
    await waitFor(() => expect(call).toBe(1));
    act(() => raiseWorktreeFilesChanged({ worktreePaths: [WORKTREE] }));
    await waitFor(() => expect(result.current.patch).toBe(newer));
    await act(async () => {
      slow.resolve(older);
    });

    expect(result.current.patch).toBe(newer);
  });

  it('drops a late answer for the worktree it left', async () => {
    const { result, rerender } = open();
    await settled(result);
    const slow: { resolve: (patch: string) => void } = { resolve: () => undefined };
    let isFirst = true;
    stubStoryInvoke({
      worktree_diff_files: [],
      worktree_diff: ({ worktreePath }: { readonly worktreePath: string }) => {
        if (worktreePath === WORKTREE && isFirst) {
          isFirst = false;
          return new Promise<string>((resolve) => {
            slow.resolve = resolve;
          });
        }
        return patches[worktreePath] ?? '';
      },
      worktree_status: null,
      worktree_commits: [],
    });

    act(() => raiseWorktreeFilesChanged({ worktreePaths: [WORKTREE] }));
    await waitFor(() => expect(isFirst).toBe(false));
    rerender({ path: OTHER });
    await waitFor(() =>
      expect(result.current.files.map((file) => file.path)).toEqual(['ledger.ts']),
    );
    await act(async () => {
      slow.resolve(patchOf([{ ...REFUNDS, after: 'stale' }]));
    });

    expect(result.current.files.map((file) => file.path)).toEqual(['ledger.ts']);
  });

  it('reads again on its own for an edit made outside the app', async () => {
    const { result } = open();
    await settled(result);
    patches[WORKTREE] = patchOf([REFUNDS, { ...LEDGER, after: 'edited in the editor' }]);

    act(() => poll.run());

    await waitFor(() => expect(result.current.patch).toContain('edited in the editor'));
  });

  it('follows the worktree a loader based view watches', async () => {
    const loader = () => Promise.resolve(patches[WORKTREE] ?? '');
    const { result } = renderHook(() =>
      useSessionDiff({ sessionId: null, worktreePath: null, loader, watchPath: WORKTREE }),
    );
    await settled(result);
    patches[WORKTREE] = patchOf([{ ...REFUNDS, after: 'rounded to the cent' }, LEDGER]);

    act(() => raiseWorktreeFilesChanged({ worktreePaths: [WORKTREE] }));

    await waitFor(() => expect(result.current.patch).toContain('to the cent'));
    expect(result.current.loading).toBe(false);
  });

  it('drops a late answer of the loader it left', async () => {
    const answers: Array<(raw: string) => void> = [];
    const firstReads: Array<string> = [patchOf([REFUNDS, LEDGER])];
    const first = () => {
      const ready = firstReads.shift();
      return ready !== undefined
        ? Promise.resolve(ready)
        : new Promise<string>((resolve) => {
            answers.push(resolve);
          });
    };
    const second = () => Promise.resolve(patchOf([{ ...LEDGER, after: 'second source' }]));
    const { result, rerender } = renderHook(
      ({ loader }: { readonly loader: () => Promise<string> }) =>
        useSessionDiff({ sessionId: null, worktreePath: null, loader, watchPath: WORKTREE }),
      { initialProps: { loader: first } },
    );
    await settled(result);
    act(() => raiseWorktreeFilesChanged({ worktreePaths: [WORKTREE] }));
    await waitFor(() => expect(answers).toHaveLength(1));

    rerender({ loader: second });
    await waitFor(() => expect(result.current.patch).toContain('second source'));
    await act(async () => {
      answers[0]?.(patchOf([{ ...REFUNDS, after: 'first source, late' }]));
    });

    expect(result.current.patch).toContain('second source');
    expect(result.current.files.map((file) => file.path)).toEqual(['ledger.ts']);
  });

  it('drops a file that was deleted on disk', async () => {
    const { result } = open();
    await settled(result);
    patches[WORKTREE] = patchOf([LEDGER]);

    act(() => raiseWorktreeFilesChanged({ worktreePaths: [WORKTREE] }));

    await waitFor(() =>
      expect(result.current.files.map((file) => file.path)).toEqual(['ledger.ts']),
    );
  });
});
