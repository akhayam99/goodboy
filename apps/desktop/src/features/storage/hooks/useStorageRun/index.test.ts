// @vitest-environment happy-dom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';

vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);

import { useStorageRun } from './index';

const KEY = 'storage:/work/Harborline/payments-api';

type Deferred = {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (error: Error) => void;
};

const deferred = (): Deferred => {
  let resolve: () => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<void>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

describe('useStorageRun', () => {
  it('keeps the busy mark when the page unmounts and comes back while the work runs', async () => {
    const gate = deferred();
    const first = renderHook(() => useStorageRun({ key: KEY }));
    let outcome: Promise<boolean> = Promise.resolve(false);
    act(() => {
      outcome = first.result.current.start({
        actionId: 'storage.remove',
        failureTitle: "Couldn't remove this folder",
        task: () => gate.promise,
      });
    });
    expect(first.result.current.isBusy).toBe(true);
    first.unmount();

    const second = renderHook(() => useStorageRun({ key: KEY }));
    expect(second.result.current.isBusy).toBe(true);

    await act(async () => {
      gate.resolve();
      await outcome;
    });
    expect(second.result.current.isBusy).toBe(false);
    expect(await outcome).toBe(true);
  });

  it('answers false and clears the mark when the work throws', async () => {
    const { result } = renderHook(() => useStorageRun({ key: KEY }));
    let isDone = true;
    await act(async () => {
      isDone = await result.current.start({
        actionId: 'storage.remove',
        failureTitle: "Couldn't remove this folder",
        task: () => Promise.reject(new Error('Acme folder is in use')),
      });
    });
    expect(isDone).toBe(false);
    expect(result.current.isBusy).toBe(false);
  });
});
