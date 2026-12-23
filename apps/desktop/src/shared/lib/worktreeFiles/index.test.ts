import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock('@tauri-apps/api/core', () => ({ invoke: h.invoke }));

import { invokeCommand } from '../invokeCommand';
import { raiseWorktreeFilesChanged } from './raiseWorktreeFilesChanged';
import { subscribeWorktreeFiles } from './subscribeWorktreeFiles';
import { worktreeWritePathsOf } from './worktreeWritePathsOf';

const WORKTREE = '/repo/ledger-core';

beforeEach(() => {
  vi.clearAllMocks();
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
    h.invoke.mockResolvedValueOnce({ sha: 'abc' });

    await invokeCommand('worktree_integrate_candidate', { args: { worktreePath: WORKTREE } });

    expect(listener).toHaveBeenCalledWith({ source: 'write' });
    stop();
  });

  it('raises the signal after a writer command fails, since a part may be written', async () => {
    const listener = vi.fn();
    const stop = subscribeWorktreeFiles({ worktreePath: WORKTREE, listener });
    h.invoke.mockRejectedValueOnce({ kind: 'io', message: 'the folder is locked' });

    await invokeCommand('history_plan_apply', { args: { worktreePath: WORKTREE } }).catch(
      () => undefined,
    );

    expect(listener).toHaveBeenCalledTimes(1);
    stop();
  });

  it('stays quiet for a read command', async () => {
    const listener = vi.fn();
    const stop = subscribeWorktreeFiles({ worktreePath: WORKTREE, listener });
    h.invoke.mockResolvedValueOnce('');

    await invokeCommand('worktree_diff', { worktreePath: WORKTREE });

    expect(listener).not.toHaveBeenCalled();
    stop();
  });
});
