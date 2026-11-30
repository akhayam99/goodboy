import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { listen, type EventCallback } from '@tauri-apps/api/event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../store/storyHarness';
import { modelStatusOf } from '../testing/modelStatusOf';
import { ModelStatusLine } from '.';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

const handlers: EventCallback<unknown>[] = [];

const settle = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
  });
};

const statusText = (): string => screen.getByRole('status').textContent ?? '';

const callsTo = (command: string): number =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).length;

beforeEach(() => {
  resetStorySpies();
  handlers.length = 0;
  Object.defineProperty(window, '__TAURI_INTERNALS__', { configurable: true, value: {} });
  vi.mocked(listen).mockImplementation(async (_name, handler) => {
    handlers.push(handler);
    return () => undefined;
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('ModelStatusLine', () => {
  it('renders nothing while the model is ready', async () => {
    stubStoryInvoke({ transcribe_model_status: () => modelStatusOf({ state: 'ready' }) });
    const { container } = render(<ModelStatusLine variant="meeting" />);
    await settle();

    expect(container.innerHTML).toBe('');
  });

  it('renders nothing when Rust answers nothing yet', async () => {
    stubStoryInvoke({ transcribe_model_status: () => undefined });
    const { container } = render(<ModelStatusLine variant="settings" />);
    await settle();

    expect(container.innerHTML).toBe('');
  });

  it('shows a quiet progress line while the model downloads', async () => {
    stubStoryInvoke({
      transcribe_model_status: () =>
        modelStatusOf({ state: 'downloading', doneBytes: 287_000_000 }),
    });
    render(<ModelStatusLine variant="meeting" />);
    await settle();

    expect(statusText()).toContain('Downloading the speech model, 50% of 547 MB');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('adds the privacy line and Cancel in Settings', async () => {
    stubStoryInvoke({
      transcribe_model_status: () =>
        modelStatusOf({ state: 'downloading', doneBytes: 287_000_000 }),
      transcribe_model_cancel: () => modelStatusOf({ revision: 2, state: 'downloading' }),
    });
    render(<ModelStatusLine variant="settings" />);
    await settle();

    expect(statusText()).toContain('The request carries nothing from your calls or notes');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cancel download' }));
    });

    expect(callsTo('transcribe_model_cancel')).toBe(1);
  });

  it('follows the progress events', async () => {
    stubStoryInvoke({
      transcribe_model_status: () => modelStatusOf({ revision: 1, state: 'downloading' }),
    });
    render(<ModelStatusLine variant="meeting" />);
    await settle();

    act(() => {
      for (const handler of handlers) {
        handler({
          event: 'transcribe-model',
          id: 1,
          payload: modelStatusOf({ revision: 2, state: 'downloading', doneBytes: 574_000_000 }),
        });
      }
    });

    expect(statusText()).toContain('100%');
  });

  it('shows the failure line and Retry starts the download again', async () => {
    stubStoryInvoke({
      transcribe_model_status: () =>
        modelStatusOf({ revision: 3, state: 'failed', failure: 'network', message: 'offline' }),
      transcribe_model_retry: () => modelStatusOf({ revision: 4, state: 'downloading' }),
    });
    render(<ModelStatusLine variant="meeting" />);
    await settle();

    expect(statusText()).toContain('Check your connection');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry download' }));
    });

    expect(callsTo('transcribe_model_retry')).toBe(1);
    expect(statusText()).toContain('Downloading the speech model');
  });

  it('shows the error and keeps the failure when Retry is rejected', async () => {
    stubStoryInvoke({
      transcribe_model_status: () =>
        modelStatusOf({ revision: 3, state: 'failed', failure: 'disk', message: 'full' }),
      transcribe_model_retry: () => {
        throw { kind: 'failed', message: 'the download could not start' };
      },
    });
    render(<ModelStatusLine variant="meeting" />);
    await settle();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry download' }));
    });

    expect(statusText()).toContain("Couldn't save the speech model");
    expect(statusText()).toContain('the download could not start');
  });
});
