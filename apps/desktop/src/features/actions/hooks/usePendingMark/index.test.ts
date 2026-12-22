// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { MARK_AFTER_MS } from '../../../../shared/lib/markWaitOf';
import { usePendingMark } from './index';

type Props = {
  readonly startedAt: number | null;
  readonly token: number | null;
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('usePendingMark', () => {
  it('draws no mark for an action that settles under 150 ms', () => {
    const initialProps: Props = { startedAt: Date.now(), token: 1 };
    const { result, rerender } = renderHook((props: Props) => usePendingMark(props), {
      initialProps,
    });
    expect(result.current).toBe(false);
    act(() => {
      vi.advanceTimersByTime(MARK_AFTER_MS - 1);
    });
    rerender({ startedAt: null, token: null });
    act(() => {
      vi.advanceTimersByTime(MARK_AFTER_MS);
    });
    expect(result.current).toBe(false);
  });

  it('draws the mark once the action passes 150 ms', () => {
    const startedAt = Date.now();
    const { result } = renderHook(() => usePendingMark({ startedAt, token: 1 }));
    act(() => {
      vi.advanceTimersByTime(MARK_AFTER_MS);
    });
    expect(result.current).toBe(true);
  });
});
