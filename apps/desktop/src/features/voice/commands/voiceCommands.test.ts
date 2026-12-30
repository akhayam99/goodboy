import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../store/storyHarness';
import { commandWordsOf } from '../../commands/commandWordsOf';
import { commandWordsSlot } from '../commandWordsSlot';
import { warmCommandWords } from '../warmCommandWords';
import { voiceCaptureCancel } from './voiceCaptureCancel';
import { voiceCaptureStart } from './voiceCaptureStart';
import { voiceCaptureStop } from './voiceCaptureStop';
import { voiceListenPause } from './voiceListenPause';
import { voiceListenResume } from './voiceListenResume';
import { voiceListenStart } from './voiceListenStart';
import { voiceListenStop } from './voiceListenStop';
import { voiceListenWait } from './voiceListenWait';
import { voiceWindowRelease } from './voiceWindowRelease';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);

beforeEach(async () => {
  resetStorySpies();
  commandWordsSlot.words = null;
  await warmCommandWords();
  stubStoryInvoke({
    voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
    voice_capture_stop: () => null,
    voice_capture_cancel: () => null,
    voice_listen_start: () => ({ listenId: 'voice-listen-1' }),
    voice_listen_pause: () => null,
    voice_listen_resume: () => null,
    voice_listen_stop: () => null,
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
      isQuiet: true,
      awaited: ['voice-capture-0'],
    });

    expect(started).toEqual({ captureId: 'voice-capture-1' });
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_capture_start', {
      windowLabel: 'win-2',
      language: 'auto',
      vocabulary: { names: ['ledger-core'], words: commandWordsOf({ languages: ['it', 'en'] }) },
      hints: { offered: ['it', 'en'], settled: null },
      isQuiet: true,
      awaited: ['voice-capture-0'],
    });
  });

  it.each([
    ['hold to talk', 'voice_capture_start', voiceCaptureStart],
    ['dictation', 'voice_listen_start', voiceListenStart],
  ])('%s opens the microphone at once when the words are not loaded yet', (_, command, start) => {
    commandWordsSlot.words = null;

    void start({
      windowLabel: 'main',
      language: 'auto',
      vocabulary: ['ledger-core'],
      offered: ['it', 'en'],
      settled: null,
      isQuiet: false,
      awaited: [],
    });

    expect(storySpies.tauriInvoke).toHaveBeenCalledWith(
      command,
      expect.objectContaining({
        windowLabel: 'main',
        language: 'auto',
        vocabulary: { names: ['ledger-core'], words: {} },
      }),
    );
  });

  it('opens the microphone without the words when they fail to load', async () => {
    commandWordsSlot.words = null;
    vi.doMock('../../commands/commandWordsOf', () => {
      throw new Error('chunk load failed');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await warmCommandWords();
    const started = await voiceCaptureStart({
      windowLabel: 'main',
      language: 'auto',
      vocabulary: [],
      offered: ['it', 'en'],
      settled: null,
      isQuiet: false,
      awaited: [],
    });
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(2));
    vi.doUnmock('../../commands/commandWordsOf');
    warn.mockRestore();

    expect(started).toEqual({ captureId: 'voice-capture-1' });
    expect(commandWordsSlot.words).toBeNull();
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
        isQuiet: false,
        awaited: [],
      }),
    ).rejects.toMatchObject({
      kind: 'denied',
    });
  });

  it('listen start names its window and language and returns the listen id', async () => {
    const started = await voiceListenStart({
      windowLabel: 'win-2',
      language: 'auto',
      vocabulary: ['ledger-core'],
      offered: ['it', 'en'],
      settled: 'it',
    });

    expect(started).toEqual({ listenId: 'voice-listen-1' });
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_listen_start', {
      windowLabel: 'win-2',
      language: 'auto',
      vocabulary: { names: ['ledger-core'], words: commandWordsOf({ languages: ['it', 'en'] }) },
      offered: ['it', 'en'],
      settled: 'it',
    });
  });

  it('pause, resume and stop name the window and the listening they act on', async () => {
    const target = { windowLabel: 'win-2', listenId: 'voice-listen-1' };
    await voiceListenPause(target);
    await voiceListenResume(target);
    await voiceListenStop(target);

    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_listen_pause', target);
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_listen_resume', target);
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_listen_stop', target);
  });

  it('wait names the window, the listening and whether the person waits', async () => {
    await voiceListenWait({ windowLabel: 'win-2', listenId: 'voice-listen-1', isWaiting: true });

    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_listen_wait', {
      windowLabel: 'win-2',
      listenId: 'voice-listen-1',
      isWaiting: true,
    });
  });

  it('release names the window whose microphone it lets go', async () => {
    await voiceWindowRelease({ windowLabel: 'win-2' });

    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('voice_window_release', {
      windowLabel: 'win-2',
    });
  });

  it('a meeting being recorded refuses the listen start with its kind', async () => {
    stubStoryInvoke({
      voice_listen_start: () => {
        throw { kind: 'meeting_recording', message: 'a meeting is being recorded' };
      },
    });

    await expect(
      voiceListenStart({
        windowLabel: 'main',
        language: 'en',
        vocabulary: [],
        offered: ['en'],
        settled: null,
      }),
    ).rejects.toMatchObject({ kind: 'meeting_recording' });
  });
});
