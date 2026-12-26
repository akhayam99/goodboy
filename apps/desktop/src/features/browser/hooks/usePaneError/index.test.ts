// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePaneError } from './index';

const BUSY = { kind: 'refused', message: 'profile-busy' };
const GONE = { kind: 'failed', message: 'window-gone' };

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('usePaneError', () => {
  it('takes the busy line away once a clear can no longer run', () => {
    const { result } = renderHook(() => usePaneError());
    act(() => result.current.fail({ error: BUSY }));
    expect(result.current.error).toBe('Browser data is still clearing. Retry in a moment.');

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(result.current.error).toBeNull();
  });

  it('takes the busy line away at once when the clear answers', () => {
    const { result } = renderHook(() => usePaneError());
    act(() => result.current.fail({ error: BUSY }));
    act(() => result.current.end({ kinds: ['busy'] }));

    expect(result.current.error).toBeNull();
  });

  it('keeps an error that is not over', () => {
    const { result } = renderHook(() => usePaneError());
    act(() => result.current.fail({ error: GONE }));
    act(() => result.current.end({ kinds: ['busy'] }));
    act(() => result.current.end({ kinds: ['view'] }));
    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(result.current.error).toBe('This window lost the tab. Open the page again.');
  });

  it('never lets an old timer take a newer error', () => {
    const { result } = renderHook(() => usePaneError());
    act(() => result.current.fail({ error: BUSY }));
    act(() => {
      vi.advanceTimersByTime(9_000);
    });
    act(() => result.current.fail({ error: GONE }));
    act(() => {
      vi.advanceTimersByTime(9_000);
    });

    expect(result.current.error).toBe('This window lost the tab. Open the page again.');
  });
});
