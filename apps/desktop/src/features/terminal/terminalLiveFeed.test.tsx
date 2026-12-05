// @vitest-environment happy-dom

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { storySpies } from '../../store/storyHarness';
import { useTerminalLedger } from './hooks/useTerminalLedger';
import { useTerminalLive } from './hooks/useTerminalLive';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);

const LIVE = [{ id: 'term-1', pid: 10, foregroundPid: 11, foregroundCommand: 'pnpm dev' }];

const listLiveCalls = (): number =>
  storySpies.tauriInvoke.mock.calls.filter(([command]) => command === 'terminal_list_live').length;

const advance = async (ms: number): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
  storySpies.tauriInvoke.mockReset();
  storySpies.tauriInvoke.mockImplementation(async (command?: unknown) =>
    command === 'terminal_list_live' ? LIVE : null,
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the terminal live poll', () => {
  it('serves every reader from one timer and stops when the last reader leaves', async () => {
    const first = renderHook(() => useTerminalLedger({ isEnabled: true }));
    const second = renderHook(() => useTerminalLive({ isEnabled: true }));
    await advance(0);
    await advance(4000);

    expect(listLiveCalls()).toBe(3);
    expect([...first.result.current.busy]).toEqual(['term-1']);
    expect(second.result.current).toHaveLength(1);

    first.unmount();
    await advance(2000);
    expect(listLiveCalls()).toBe(4);

    second.unmount();
    await advance(10_000);
    expect(listLiveCalls()).toBe(4);
  });

  it('asks nothing while no terminal is shown', async () => {
    renderHook(() => useTerminalLive({ isEnabled: false }));
    await advance(10_000);

    expect(listLiveCalls()).toBe(0);
  });
});
