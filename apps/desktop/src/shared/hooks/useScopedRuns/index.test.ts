// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { MARK_AFTER_MS } from '../../lib/markWaitOf';
import { useScopedRuns } from './index';

vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);

const SCOPE = 'next:session-1';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

type Gate = {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
};

const gateOf = (): Gate => {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

describe('useScopedRuns', () => {
  it('keeps a run busy after the surface that started it is gone', async () => {
    const gate = gateOf();
    const first = renderHook(() => useScopedRuns({ scope: SCOPE }));
    let running: Promise<boolean> = Promise.resolve(false);
    act(() => {
      running = first.result.current.claim({ key: 'rebase', task: () => gate.promise });
    });
    first.unmount();

    const second = renderHook(() => useScopedRuns({ scope: SCOPE }));
    await waitFor(() => expect(second.result.current.pendingKeys.has('rebase')).toBe(true));

    await act(async () => {
      gate.resolve();
      await running;
    });
    await waitFor(() => expect(second.result.current.pendingKeys.has('rebase')).toBe(false));
  });

  it('refuses a second claim of the same key while one waits', async () => {
    const gate = gateOf();
    const { result } = renderHook(() => useScopedRuns({ scope: SCOPE }));
    let running: Promise<boolean> = Promise.resolve(false);
    act(() => {
      running = result.current.claim({ key: 'push', task: () => gate.promise });
    });

    const wasSecondRun = await result.current.claim({ key: 'push', task: async () => undefined });

    expect(wasSecondRun).toBe(false);
    await act(async () => {
      gate.resolve();
      await running;
    });
  });

  it('shows no busy key for a task that ends under 150 ms', async () => {
    const { result } = renderHook(() => useScopedRuns({ scope: SCOPE }));
    await act(async () => {
      await result.current.claim({ key: 'quick', task: async () => undefined });
    });

    expect(result.current.pendingKeys.has('quick')).toBe(false);
    expect(store.getState().actionRuns[`${SCOPE}:quick`]).toBeUndefined();
    expect(MARK_AFTER_MS).toBe(150);
  });

  it('throws the failure to the caller and keeps no run', async () => {
    const { result } = renderHook(() => useScopedRuns({ scope: SCOPE }));

    await expect(
      result.current.claim({
        key: 'push',
        task: async () => {
          throw new Error('origin said no');
        },
      }),
    ).rejects.toThrow('origin said no');
    expect(store.getState().actionRuns[`${SCOPE}:push`]).toBeUndefined();
  });
});
