// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { tauriGhRunner } from '../../../features/integrations/github/github';
import { stubStoryInvoke } from '../../../store/storyHarness';
import { beginCancellable } from './beginCancellable';
import { CancelledError } from './CancelledError';
import { cancelIdOf } from './cancelIdOf';
import { stopCancellable } from './stopCancellable';

type Call = { readonly command: string; readonly args: Record<string, unknown> };

const calls: Array<Call> = [];

const argsOf = ({ value }: { readonly value: unknown }): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value)) : {};

const record =
  ({ command, result }: { readonly command: string; readonly result: unknown }) =>
  (args: unknown) => {
    calls.push({ command, args: argsOf({ value: args }) });
    return result;
  };

beforeEach(() => {
  calls.length = 0;
  stubStoryInvoke({ proc_cancel: record({ command: 'proc_cancel', result: true }) });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the cancel key of a long action', () => {
  it('hands out one id while the action runs and none before or after', () => {
    expect(cancelIdOf({ key: 'pr:mount-ledger' })).toBeUndefined();

    const running = beginCancellable({ key: 'pr:mount-ledger' });
    const id = cancelIdOf({ key: 'pr:mount-ledger' });
    running.end();

    expect(typeof id).toBe('string');
    expect(cancelIdOf({ key: 'pr:mount-ledger' })).toBeUndefined();
  });

  it('keeps the same id for the second step of one action', () => {
    const running = beginCancellable({ key: 'pr:mount-ledger' });

    const first = cancelIdOf({ key: 'pr:mount-ledger' });
    const second = cancelIdOf({ key: 'pr:mount-ledger' });
    running.end();

    expect(first).toBe(second);
  });

  it('tells Rust to cancel that id and refuses to start the next step', async () => {
    const running = beginCancellable({ key: 'pr:mount-ledger' });
    const id = cancelIdOf({ key: 'pr:mount-ledger' });

    const isStopped = await stopCancellable({ key: 'pr:mount-ledger' });

    expect(isStopped).toBe(true);
    expect(calls).toEqual([{ command: 'proc_cancel', args: { id } }]);
    expect(() => cancelIdOf({ key: 'pr:mount-ledger' })).toThrow(CancelledError);
    running.end();
  });

  it('is a no-op for a stop that lands after the action ended', async () => {
    const running = beginCancellable({ key: 'push:mount-ledger' });
    running.end();

    expect(await stopCancellable({ key: 'push:mount-ledger' })).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it('sends the stop again until Rust has registered the id, so an early stop is not lost', async () => {
    vi.useFakeTimers();
    const answers = [false, false, true];
    stubStoryInvoke({
      proc_cancel: (args: unknown) => {
        calls.push({ command: 'proc_cancel', args: argsOf({ value: args }) });
        return answers.shift() ?? true;
      },
    });
    const running = beginCancellable({ key: 'pr:mount-ledger' });
    const id = cancelIdOf({ key: 'pr:mount-ledger' });

    const stopped = stopCancellable({ key: 'pr:mount-ledger' });
    await vi.advanceTimersByTimeAsync(500);

    expect(await stopped).toBe(true);
    expect(calls).toEqual([
      { command: 'proc_cancel', args: { id } },
      { command: 'proc_cancel', args: { id } },
      { command: 'proc_cancel', args: { id } },
    ]);
    running.end();
    vi.useRealTimers();
  });

  it('stops sending once the action ended, so a late stop reaches nothing', async () => {
    vi.useFakeTimers();
    stubStoryInvoke({
      proc_cancel: (args: unknown) => {
        calls.push({ command: 'proc_cancel', args: argsOf({ value: args }) });
        return false;
      },
    });
    const running = beginCancellable({ key: 'push:mount-ledger' });

    const stopped = stopCancellable({ key: 'push:mount-ledger' });
    await vi.advanceTimersByTimeAsync(250);
    const sentWhileRunning = calls.length;
    running.end();
    await vi.advanceTimersByTimeAsync(1000);

    expect(sentWhileRunning).toBeGreaterThan(1);
    expect(await stopped).toBe(true);
    expect(calls).toHaveLength(sentWhileRunning);
    vi.useRealTimers();
  });

  it('stops sending when a newer action took the key', async () => {
    vi.useFakeTimers();
    stubStoryInvoke({
      proc_cancel: (args: unknown) => {
        calls.push({ command: 'proc_cancel', args: argsOf({ value: args }) });
        return false;
      },
    });
    const older = beginCancellable({ key: 'push:mount-ledger' });
    const stopped = stopCancellable({ key: 'push:mount-ledger' });
    await vi.advanceTimersByTimeAsync(150);
    const newer = beginCancellable({ key: 'push:mount-ledger' });
    const sentBeforeNewer = calls.length;
    await vi.advanceTimersByTimeAsync(1000);

    expect(await stopped).toBe(true);
    expect(calls).toHaveLength(sentBeforeNewer);
    older.end();
    newer.end();
    vi.useRealTimers();
  });

  it('reports a stop that Rust could not take as a failure', async () => {
    stubStoryInvoke({
      proc_cancel: () => Promise.reject({ kind: 'io', message: 'the command is unavailable' }),
    });
    const running = beginCancellable({ key: 'push:mount-ledger' });

    await expect(stopCancellable({ key: 'push:mount-ledger' })).rejects.toBeDefined();

    running.end();
  });

  it('does not let an old action end the key of a newer one', async () => {
    const older = beginCancellable({ key: 'push:mount-ledger' });
    const newer = beginCancellable({ key: 'push:mount-ledger' });
    older.end();

    expect(await stopCancellable({ key: 'push:mount-ledger' })).toBe(true);
    newer.end();
  });

  it('turns a cancelled gh run into a CancelledError, never a failure message', async () => {
    stubStoryInvoke({
      proc_cancel: record({ command: 'proc_cancel', result: true }),
      gh_run: (args: unknown) => {
        calls.push({ command: 'gh_run', args: argsOf({ value: args }) });
        return Promise.reject({ kind: 'cancelled', message: 'Stopped before it finished.' });
      },
    });
    const running = beginCancellable({ key: 'pr:mount-ledger' });
    const id = cancelIdOf({ key: 'pr:mount-ledger' });

    await expect(
      tauriGhRunner.run(['pr', 'create'], { cwd: '/w/ledger-core', cancelKey: 'pr:mount-ledger' }),
    ).rejects.toBeInstanceOf(CancelledError);
    running.end();

    expect(calls[0]?.args).toMatchObject({ args: ['pr', 'create'], cancelId: id });
  });

  it('sends no cancel id for a gh run that has no key', async () => {
    stubStoryInvoke({
      gh_run: (args: unknown) => {
        calls.push({ command: 'gh_run', args: argsOf({ value: args }) });
        return { stdout: '', stderr: '', exitCode: 0 };
      },
    });

    await tauriGhRunner.run(['pr', 'view'], { cwd: '/w/ledger-core' });

    expect(calls[0]?.args).not.toHaveProperty('cancelId');
  });
});
