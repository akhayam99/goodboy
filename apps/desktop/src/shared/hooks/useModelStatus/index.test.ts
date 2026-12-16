import { act, renderHook } from '@testing-library/react';
import { listen, type EventCallback } from '@tauri-apps/api/event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../store/storyHarness';
import { modelStatusOf } from '../../speechModel/testing/modelStatusOf';
import type { ModelStatus } from '../../speechModel/transcribeTypes';
import { useModelStatus } from '.';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

const handlers: EventCallback<unknown>[] = [];
const unlisten = vi.fn();

const emit = (status: ModelStatus): void => {
  for (const handler of handlers) {
    handler({ event: 'transcribe-model', id: 1, payload: status });
  }
};

const callsTo = (command: string): number =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).length;

const settle = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
  });
};

beforeEach(() => {
  resetStorySpies();
  handlers.length = 0;
  unlisten.mockReset();
  Object.defineProperty(window, '__TAURI_INTERNALS__', { configurable: true, value: {} });
  vi.mocked(listen).mockImplementation(async (_name, handler) => {
    handlers.push(handler);
    return unlisten;
  });
  stubStoryInvoke({ transcribe_model_status: () => modelStatusOf({}) });
});

afterEach(() => {
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('useModelStatus', () => {
  it('reads the status back from Rust when the window loads, so a second window joins a running download', async () => {
    stubStoryInvoke({
      transcribe_model_status: () =>
        modelStatusOf({ revision: 9, state: 'downloading', doneBytes: 100 }),
    });
    const { result } = renderHook(() => useModelStatus());
    await settle();

    expect(result.current.status?.state).toBe('downloading');
    expect(result.current.status?.doneBytes).toBe(100);
  });

  it('follows the events Rust emits', async () => {
    const { result } = renderHook(() => useModelStatus());
    await settle();

    act(() => emit(modelStatusOf({ revision: 4, state: 'ready' })));

    expect(result.current.status?.state).toBe('ready');
  });

  it('drops a late event older than what it already shows', async () => {
    const { result } = renderHook(() => useModelStatus());
    await settle();

    act(() => emit(modelStatusOf({ revision: 7, state: 'ready' })));
    act(() => emit(modelStatusOf({ revision: 5, state: 'downloading' })));

    expect(result.current.status?.state).toBe('ready');
  });

  it('drops a slow read that arrives after a newer event', async () => {
    let answer: (status: ModelStatus) => void = () => undefined;
    storySpies.tauriInvoke.mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const { result } = renderHook(() => useModelStatus());
    await settle();

    act(() => emit(modelStatusOf({ revision: 8, state: 'ready' })));
    await act(async () => {
      answer(modelStatusOf({ revision: 2, state: 'idle' }));
      await Promise.resolve();
    });

    expect(result.current.status?.state).toBe('ready');
  });

  it('retries through Rust and shows the status the command returns', async () => {
    stubStoryInvoke({
      transcribe_model_status: () =>
        modelStatusOf({ revision: 3, state: 'failed', failure: 'network', message: 'offline' }),
      transcribe_model_retry: () => modelStatusOf({ revision: 4, state: 'verifying' }),
    });
    const { result } = renderHook(() => useModelStatus());
    await settle();

    await act(async () => {
      await result.current.retry();
    });

    expect(callsTo('transcribe_model_retry')).toBe(1);
    expect(result.current.status?.state).toBe('verifying');
    expect(result.current.error).toBeNull();
  });

  it('cancels through Rust', async () => {
    stubStoryInvoke({
      transcribe_model_status: () => modelStatusOf({ revision: 3, state: 'downloading' }),
      transcribe_model_cancel: () => modelStatusOf({ revision: 4, state: 'downloading' }),
    });
    const { result } = renderHook(() => useModelStatus());
    await settle();

    await act(async () => {
      await result.current.cancel();
    });

    expect(callsTo('transcribe_model_cancel')).toBe(1);
  });

  it('keeps the old status and shows the error when a retry is rejected', async () => {
    stubStoryInvoke({
      transcribe_model_status: () =>
        modelStatusOf({ revision: 3, state: 'failed', failure: 'disk', message: 'full' }),
      transcribe_model_retry: () => {
        throw { kind: 'failed', message: 'the model download could not start' };
      },
    });
    const { result } = renderHook(() => useModelStatus());
    await settle();

    await act(async () => {
      await result.current.retry();
    });

    expect(result.current.status?.state).toBe('failed');
    expect(result.current.error?.message).toBe('the model download could not start');
  });

  it('stops listening when the window unmounts', async () => {
    const { unmount } = renderHook(() => useModelStatus());
    await settle();

    unmount();

    expect(unlisten).toHaveBeenCalledTimes(1);
  });
});
