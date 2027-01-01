import { createElement, startTransition, Suspense, use, useState } from 'react';
import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import { useShallow } from 'zustand/react/shallow';
import { createTrackedStore } from '../../createTrackedStore';
import { PERF_COUNT_NAMES } from '../../../shared/lib/perfCountNames';
import { keyedListenersOf } from './keyedListenersOf';
import { perfSeam } from '../../../shared/lib/perfSeam';

type Counter = {
  readonly hot: number;
  readonly cold: number;
  readonly other: number;
};

const setup = () => {
  const api = createStore<Counter>(() => ({ hot: 0, cold: 0, other: 0 }));
  return { api, useStore: createTrackedStore({ api }) };
};

describe('useTrackedSelector', () => {
  it('skips a selector whose read keys did not change', () => {
    const { api, useStore } = setup();
    let runs = 0;
    const { result } = renderHook(() =>
      useStore((state) => {
        runs += 1;
        return state.cold;
      }),
    );
    const before = runs;

    act(() => api.setState({ hot: 1 }));

    expect(runs).toBe(before);
    expect(result.current).toBe(0);
  });

  it('runs a selector again when a key it read changed', () => {
    const { api, useStore } = setup();
    const { result } = renderHook(() => useStore((state) => state.hot));

    act(() => api.setState({ hot: 4 }));

    expect(result.current).toBe(4);
  });

  it('always runs a selector that enumerates the state', () => {
    const { api, useStore } = setup();
    const { result } = renderHook(() => useStore((state) => Object.keys(state).length));
    const { result: whole } = renderHook(() => useStore((state) => state));

    act(() => api.setState({ other: 2 }));

    expect(result.current).toBe(3);
    expect(whole.current.other).toBe(2);
  });

  it('follows a selector that changes between renders', () => {
    const { api, useStore } = setup();
    const { result, rerender } = renderHook(
      ({ key }: { readonly key: 'hot' | 'cold' }) => useStore((state) => state[key]),
      { initialProps: { key: 'hot' } },
    );
    act(() => api.setState({ hot: 1, cold: 9 }));
    expect(result.current).toBe(1);

    rerender({ key: 'cold' });

    expect(result.current).toBe(9);
  });

  it('keeps a shallow selector stable across a skipped write', () => {
    const { api, useStore } = setup();
    const { result } = renderHook(() => useStore(useShallow((state) => ({ cold: state.cold }))));
    const first = result.current;

    act(() => api.setState({ hot: 1 }));

    expect(result.current).toBe(first);
  });
});

type WriteParams = {
  readonly write: () => void;
};

const wokenBy = ({ write }: WriteParams): number => {
  let woken = 0;
  perfSeam.counter = ({ name, amount }) => {
    woken += name === PERF_COUNT_NAMES.selectorsWoken ? (amount ?? 1) : 0;
  };
  act(write);
  perfSeam.counter = null;
  return woken;
};

describe('who a write wakes', () => {
  afterEach(() => {
    perfSeam.counter = null;
  });

  it('wakes the one hook that read the changed key among hundreds', () => {
    const { api, useStore } = setup();
    for (let index = 0; index < 300; index += 1) {
      renderHook(() => useStore((state) => state.cold));
    }
    const { result } = renderHook(() => useStore((state) => state.hot));

    expect(wokenBy({ write: () => api.setState({ hot: 1 }) })).toBe(1);
    expect(wokenBy({ write: () => api.setState({ other: 1 }) })).toBe(0);
    expect(result.current).toBe(1);
  });

  it('follows a key that the selector reads only after another one changed', () => {
    const { api, useStore } = setup();
    const { result } = renderHook(() =>
      useStore((state) => (state.hot === 0 ? 'waiting' : `cold ${state.cold}`)),
    );
    act(() => api.setState({ hot: 1 }));
    act(() => api.setState({ cold: 7 }));

    expect(result.current).toBe('cold 7');
  });

  it('wakes nobody after the last hook is gone, and hears again when one comes back', () => {
    const { api, useStore } = setup();
    const first = renderHook(() => useStore((state) => state.hot));
    first.unmount();
    expect(wokenBy({ write: () => api.setState({ hot: 1 }) })).toBe(0);

    const second = renderHook(() => useStore((state) => state.hot));
    act(() => api.setState({ hot: 2 }));

    expect(second.result.current).toBe(2);
  });

  it('does not call a listener that an earlier one of the same write stopped', () => {
    const { api } = setup();
    const keys = new Set(['hot']);
    const later = vi.fn();
    const calls: { stopLater: () => void } = { stopLater: () => undefined };
    const first = keyedListenersOf({ api }).listen({ notify: () => calls.stopLater(), keys });
    const second = keyedListenersOf({ api }).listen({ notify: later, keys });
    calls.stopLater = second.stop;

    api.setState({ hot: 1 });
    first.stop();

    expect(later).not.toHaveBeenCalled();
  });

  it('still hears the key on screen while a render that reads another one waits', async () => {
    const { api, useStore } = setup();
    const never = new Promise<never>(() => undefined);
    const show: { cold: () => void } = { cold: () => undefined };
    const Reader = () => {
      const [key, setKey] = useState<'hot' | 'cold'>('hot');
      show.cold = () => startTransition(() => setKey('cold'));
      const value = useStore((state) => state[key]);
      if (key === 'cold') {
        use(never);
      }
      return createElement('p', null, `${key} ${value}`);
    };
    render(createElement(Suspense, { fallback: 'loading' }, createElement(Reader)));
    await act(async () => show.cold());
    await act(async () => api.setState({ hot: 5 }));

    expect(screen.getByText('hot 5').isConnected).toBe(true);
  });
});
