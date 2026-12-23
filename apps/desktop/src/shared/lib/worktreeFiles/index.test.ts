vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../db', async () => (await import('../../../store/storyHarness')).dbLibModuleMock());

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
} from '../../../store/storyHarness';
import { invokeCommand } from '../invokeCommand';
import { raiseWorktreeFilesChanged } from './raiseWorktreeFilesChanged';
import { subscribeWorktreeFiles } from './subscribeWorktreeFiles';
import { worktreeWritePathsOf } from './worktreeWritePathsOf';

const WORKTREE = '/repo/ledger-core';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('worktreeWritePathsOf', () => {
  it('reads the path from a flat, nested and deeply nested argument shape', () => {
    expect(
      worktreeWritePathsOf({ command: 'worktree_start_rebase', args: { worktreePath: WORKTREE } }),
    ).toEqual([WORKTREE]);
    expect(
      worktreeWritePathsOf({
        command: 'worktree_lead_edit_apply',
        args: { args: { worktreePath: WORKTREE } },
      }),
    ).toEqual([WORKTREE]);
    expect(
      worktreeWritePathsOf({
        command: 'history_live_edit',
        args: { args: { request: { plan: { worktreePath: WORKTREE } } } },
      }),
    ).toEqual([WORKTREE]);
  });

  it('reads the checkout path of a pull', () => {
    expect(
      worktreeWritePathsOf({ command: 'checkout_fast_forward', args: { checkoutPath: WORKTREE } }),
    ).toEqual([WORKTREE]);
  });

  it('ignores a command that only reads', () => {
    expect(
      worktreeWritePathsOf({ command: 'worktree_diff', args: { worktreePath: WORKTREE } }),
    ).toEqual([]);
  });
});

describe('raiseWorktreeFilesChanged', () => {
  it('reaches only the listeners of that worktree', () => {
    const mine = vi.fn();
    const other = vi.fn();
    const stopMine = subscribeWorktreeFiles({ worktreePath: WORKTREE, listener: mine });
    const stopOther = subscribeWorktreeFiles({
      worktreePath: '/repo/notify-relay',
      listener: other,
    });

    raiseWorktreeFilesChanged({ worktreePaths: [WORKTREE] });

    expect(mine).toHaveBeenCalledWith({ source: 'write' });
    expect(other).not.toHaveBeenCalled();
    stopMine();
    stopOther();
  });

  it('stops after the listener unsubscribes', () => {
    const listener = vi.fn();
    subscribeWorktreeFiles({ worktreePath: WORKTREE, listener })();

    raiseWorktreeFilesChanged({ worktreePaths: [WORKTREE] });

    expect(listener).not.toHaveBeenCalled();
  });
});

describe('subscribeWorktreeFiles', () => {
  it('ticks a poll while visible and stops when the last listener leaves', () => {
    vi.useFakeTimers();
    const listener = vi.fn();
    const stop = subscribeWorktreeFiles({ worktreePath: WORKTREE, listener });

    vi.advanceTimersByTime(5_000);
    expect(listener).toHaveBeenCalledWith({ source: 'poll' });

    stop();
    listener.mockClear();
    vi.advanceTimersByTime(20_000);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('invokeCommand', () => {
  it('raises the signal after a writer command succeeds', async () => {
    const listener = vi.fn();
    const stop = subscribeWorktreeFiles({ worktreePath: WORKTREE, listener });
    stubStoryInvoke({ worktree_integrate_candidate: { sha: 'abc' } });

    await invokeCommand('worktree_integrate_candidate', { args: { worktreePath: WORKTREE } });

    expect(listener).toHaveBeenCalledWith({ source: 'write' });
    stop();
  });

  it('raises the signal after a writer command fails, since a part may be written', async () => {
    const listener = vi.fn();
    const stop = subscribeWorktreeFiles({ worktreePath: WORKTREE, listener });
    stubStoryInvoke({
      history_plan_apply: () => Promise.reject({ kind: 'io', message: 'the folder is locked' }),
    });

    await expect(
      invokeCommand('history_plan_apply', { args: { worktreePath: WORKTREE } }),
    ).rejects.toMatchObject({ kind: 'io' });

    expect(listener).toHaveBeenCalledTimes(1);
    stop();
  });

  it('stays quiet for a read command', async () => {
    const listener = vi.fn();
    const stop = subscribeWorktreeFiles({ worktreePath: WORKTREE, listener });
    stubStoryInvoke({ worktree_diff: '' });

    await invokeCommand('worktree_diff', { worktreePath: WORKTREE });

    expect(listener).not.toHaveBeenCalled();
    stop();
  });
});
