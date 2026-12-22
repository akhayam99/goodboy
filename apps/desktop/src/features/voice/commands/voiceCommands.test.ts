import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../store/storyHarness';
import { voiceCaptureCancel } from './voiceCaptureCancel';
import { voiceCaptureStart } from './voiceCaptureStart';
import { voiceCaptureStop } from './voiceCaptureStop';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);

beforeEach(() => {
  resetStorySpies();
  stubStoryInvoke({
    voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
    voice_capture_stop: () => null,
    voice_capture_cancel: () => null,
  });
});

describe('voice command wrappers', () => {
  it('start names its window and language and returns the capture id', async () => {
    const started = await voiceCaptureStart({
      windowLabel: 'win-2',
      language: 'auto',
      vocabulary: ['ledger-core'],
      offered: ['it', 'en'],
      settled: null,
    });

    expect(started).toEqual({ captureId: 'voice-capture-1' });
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_capture_start', {
      windowLabel: 'win-2',
      language: 'auto',
      vocabulary: ['ledger-core'],
      offered: ['it', 'en'],
      settled: null,
    });
  });

  it('stop and cancel name the capture they end', async () => {
    await voiceCaptureStop({ captureId: 'voice-capture-1' });
    await voiceCaptureCancel({ captureId: 'voice-capture-2' });

    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_capture_stop', {
      captureId: 'voice-capture-1',
    });
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_capture_cancel', {
      captureId: 'voice-capture-2',
    });
  });

  it('turns a Rust fault into a command error with its kind', async () => {
    stubStoryInvoke({
      voice_capture_start: () => {
        throw { kind: 'denied', message: 'the microphone is blocked for Goodboy' };
      },
    });

    await expect(
      voiceCaptureStart({
        windowLabel: 'main',
        language: 'en',
        vocabulary: [],
        offered: ['it', 'en'],
        settled: null,
      }),
    ).rejects.toMatchObject({
      kind: 'denied',
    });
  });
});
