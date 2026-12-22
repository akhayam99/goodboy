import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePressed } from './index';

type Deferred = {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (error: unknown) => void;
};

const deferred = (): Deferred => {
  let resolve: () => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<void>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
};

describe('usePressed', () => {
  it('marks only the pressed key until the task settles', async () => {
    const gate = deferred();
    const { result } = renderHook(() => usePressed());

    let outcome: Promise<void> = Promise.resolve();
    act(() => {
      outcome = result.current.press({ key: 'drop', task: () => gate.promise });
    });
    expect(result.current.pressedKey).toBe('drop');

    await act(async () => {
      gate.resolve();
      await outcome;
    });
    expect(result.current.pressedKey).toBeNull();
  });

  it('ignores a second press while one runs', async () => {
    const gate = deferred();
    const { result } = renderHook(() => usePressed());
    let calls = 0;

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.press({
        key: 'approve',
        task: () => {
          calls += 1;
          return gate.promise;
        },
      });
    });
    await act(async () => {
      await result.current.press({
        key: 'drop',
        task: async () => {
          calls += 1;
        },
      });
    });
    expect(calls).toBe(1);
    expect(result.current.pressedKey).toBe('approve');

    await act(async () => {
      gate.resolve();
      await first;
    });
  });

  it('clears the key when the task throws', async () => {
    const gate = deferred();
    const { result } = renderHook(() => usePressed());

    let outcome: Promise<void> = Promise.resolve();
    act(() => {
      outcome = result.current.press({ key: 'retry', task: () => gate.promise });
    });
    const settled = outcome.catch((error: unknown) => error);
    await act(async () => {
      gate.reject(new Error('Acme sync failed'));
      await settled;
    });
    expect(result.current.pressedKey).toBeNull();
    expect(await settled).toBeInstanceOf(Error);
  });
});
