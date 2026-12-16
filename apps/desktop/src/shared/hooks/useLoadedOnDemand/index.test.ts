// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { useLoadedOnDemand } from '.';

type Slot = {
  value: string | null;
};

type HookProps = {
  readonly shouldLoad: boolean;
};

type LoaderParams = {
  readonly slot: Slot;
  readonly failures: number;
};

const loaderOf = ({ slot, failures }: LoaderParams) => {
  let left = failures;
  return vi.fn(async () => {
    if (left > 0) {
      left -= 1;
      throw new Error('chunk missing');
    }
    slot.value = 'engine';
    return 'engine';
  });
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('useLoadedOnDemand', () => {
  it('loads nothing until asked, then hands the loaded value to every later mount at once', async () => {
    const slot: Slot = { value: null };
    const load = loaderOf({ slot, failures: 0 });
    const peek = () => slot.value;

    const onError = vi.fn();

    const idle = renderHook(() => useLoadedOnDemand({ load, peek, shouldLoad: false, onError }));
    expect(idle.result.current.loaded).toBeNull();
    expect(load).not.toHaveBeenCalled();

    const asking = renderHook(() => useLoadedOnDemand({ load, peek, shouldLoad: true, onError }));
    await waitFor(() => expect(asking.result.current.loaded).toBe('engine'));

    const later = renderHook(() => useLoadedOnDemand({ load, peek, shouldLoad: false, onError }));
    expect(later.result.current.loaded).toBe('engine');
    expect(onError).not.toHaveBeenCalled();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('reports a failed load once, stops loading, and loads again only when asked again', async () => {
    const slot: Slot = { value: null };
    const load = loaderOf({ slot, failures: 1 });
    const peek = () => slot.value;
    const onError = vi.fn();

    const hook = renderHook(
      ({ shouldLoad }: HookProps) => useLoadedOnDemand({ load, peek, shouldLoad, onError }),
      { initialProps: { shouldLoad: true } },
    );
    await waitFor(() => expect(hook.result.current.hasFailed).toBe(true));
    expect(onError).toHaveBeenCalledTimes(1);
    expect(hook.result.current.loaded).toBeNull();
    hook.rerender({ shouldLoad: true });
    expect(load).toHaveBeenCalledTimes(1);

    hook.rerender({ shouldLoad: false });
    expect(hook.result.current.hasFailed).toBe(false);
    hook.rerender({ shouldLoad: true });
    await waitFor(() => expect(hook.result.current.loaded).toBe('engine'));
    expect(load).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenCalledTimes(1);
  });
});
