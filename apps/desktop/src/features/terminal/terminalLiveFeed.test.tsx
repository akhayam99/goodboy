// @vitest-environment happy-dom

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTerminalLedger } from './hooks/useTerminalLedger';
import { useTerminalLive } from './hooks/useTerminalLive';

const { listLive } = vi.hoisted(() => ({
  listLive: vi.fn(async () => [
    { id: 'term-1', pid: 10, foregroundPid: 11, foregroundCommand: 'pnpm dev' },
  ]),
}));

vi.mock('./terminal', () => ({ invokeTerminalListLive: listLive }));

const advance = async (ms: number): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
  listLive.mockClear();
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

    expect(listLive).toHaveBeenCalledTimes(3);
    expect([...first.result.current.busy]).toEqual(['term-1']);
    expect(second.result.current).toHaveLength(1);

    first.unmount();
    await advance(2000);
    expect(listLive).toHaveBeenCalledTimes(4);

    second.unmount();
    await advance(10_000);
    expect(listLive).toHaveBeenCalledTimes(4);
  });

  it('asks nothing while no terminal is shown', async () => {
    renderHook(() => useTerminalLive({ isEnabled: false }));
    await advance(10_000);

    expect(listLive).not.toHaveBeenCalled();
  });
});
