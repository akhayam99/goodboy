// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../../store/storyHarness';
import { modelStatusOf } from '../../../../shared/speechModel/testing/modelStatusOf';
import { MicNotice } from './MicNotice';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

const settle = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
  });
};

const callsTo = (command: string): number =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).length;

beforeEach(() => {
  resetStorySpies();
  Object.defineProperty(window, '__TAURI_INTERNALS__', { configurable: true, value: {} });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('the notice of a speech model that is not there yet', () => {
  it('shows the percent while the model downloads', async () => {
    stubStoryInvoke({
      transcribe_model_status: () =>
        modelStatusOf({ state: 'downloading', doneBytes: 287_000_000 }),
    });
    render(<MicNotice mic="downloading" />);
    await settle();

    expect(screen.getByRole('status').textContent).toContain(
      'The speech model is downloading, 50 percent. Typing works now.',
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says the model is ready once the download ended, and starts nothing', async () => {
    stubStoryInvoke({ transcribe_model_status: () => modelStatusOf({ state: 'ready' }) });
    render(<MicNotice mic="downloading" />);
    await settle();

    expect(screen.getByRole('status').textContent).toContain(
      'The speech model is ready. Click the microphone to talk.',
    );
    expect(screen.getByRole('status').textContent).not.toContain('downloading');
    expect(callsTo('voice_listen_start')).toBe(0);
    expect(callsTo('voice_capture_start')).toBe(0);
  });

  it('says why a download failed and retries it from the button', async () => {
    stubStoryInvoke({
      transcribe_model_status: () => modelStatusOf({ state: 'failed', failure: 'network' }),
      transcribe_model_retry: () => modelStatusOf({ revision: 2, state: 'downloading' }),
    });
    render(<MicNotice mic="downloading" />);
    await settle();

    expect(screen.getByRole('status').textContent).toContain(
      "Couldn't download the speech model. Check your connection, then retry.",
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry download' }));
    await settle();

    expect(callsTo('transcribe_model_retry')).toBe(1);
    expect(screen.getByRole('status').textContent).toContain(
      'The speech model is downloading, 0 percent. Typing works now.',
    );
  });

  it('keeps the failed line and shows the reason when the retry fails', async () => {
    stubStoryInvoke({
      transcribe_model_status: () => modelStatusOf({ state: 'failed', failure: 'network' }),
      transcribe_model_retry: () => {
        throw { kind: 'failed', message: 'The download could not start.' };
      },
    });
    render(<MicNotice mic="downloading" />);
    await settle();

    fireEvent.click(screen.getByRole('button', { name: 'Retry download' }));
    await settle();

    const text = screen.getByRole('status').textContent ?? '';
    expect(text).toContain("Couldn't download the speech model.");
    expect(text).toContain('The download could not start.');
  });
});

describe('the notice of a blocked microphone', () => {
  it('says macOS blocks the microphone and where to allow it', () => {
    render(<MicNotice mic="blocked" />);

    expect(screen.getByRole('status').textContent).toContain(
      'macOS is blocking the microphone. Allow it in System Settings, Privacy, Microphone.',
    );
    expect(screen.getByRole('status').textContent).toContain('Typing works now.');
    expect(screen.getByRole('button', { name: 'Open System Settings' }).textContent).toBe(
      'Open System Settings',
    );
  });
});
