// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../../store/storyHarness';
import type { CommandError } from '../../../../shared/lib/invokeCommand';
import { commandWordsOf } from '../../../commands/commandWordsOf';
import type { VoiceLanguage } from '../../voiceTypes';
import { TAP_MAX_MS } from '../../tapOrHoldOf';
import { voiceTalkPort } from '../../voiceTalkPort';
import { warmCommandWords } from '../../warmCommandWords';
import { useVoiceTalkKey } from '.';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

const callsTo = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).map((call) => call[1]);

const settle = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

const keyDown = (init: KeyboardEventInit = {}): void => {
  window.dispatchEvent(
    new KeyboardEvent('keydown', { code: 'Space', ctrlKey: true, cancelable: true, ...init }),
  );
};

const keyUp = (init: KeyboardEventInit = {}): void => {
  vi.advanceTimersByTime(1000);
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', ctrlKey: true, ...init }));
};

type MountParams = {
  readonly isEnabled?: boolean;
  readonly language?: VoiceLanguage;
};

const faults: CommandError[] = [];
const presses: string[] = [];
const taps: string[] = [];

const mount = ({ isEnabled = true, language = 'it' }: MountParams = {}) =>
  renderHook(
    (props: Required<MountParams>) =>
      useVoiceTalkKey({
        windowLabel: 'main',
        language: props.language,
        getVocabulary: () => ['ledger-core'],
        getLanguageHints: () => ({ offered: ['it', 'en'], settled: 'it' }),
        isEnabled: props.isEnabled,
        onPress: () => presses.push('press'),
        onTapStart: () => taps.push('tap-start'),
        onTap: () => taps.push('tap'),
        onFault: ({ error }) => faults.push(error),
      }),
    { initialProps: { isEnabled, language } },
  );

beforeEach(async () => {
  await warmCommandWords();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  resetStorySpies();
  faults.length = 0;
  taps.length = 0;
  presses.length = 0;
  stubStoryInvoke({
    voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
    voice_capture_keep: () => null,
    voice_capture_stop: () => null,
    voice_capture_cancel: () => null,
  });
});

afterEach(() => {
  vi.useRealTimers();
});

const becomeHold = async (): Promise<void> => {
  await settle();
  vi.advanceTimersByTime(TAP_MAX_MS);
  await settle();
};

const quietWarn = () => vi.spyOn(console, 'warn').mockImplementation(() => undefined);

describe('useVoiceTalkKey', () => {
  it('starts the capture of its own window on key down and stops that capture on key up', async () => {
    mount();
    keyDown();
    await settle();
    keyUp();
    await settle();

    expect(callsTo('voice_capture_start')).toEqual([
      {
        windowLabel: 'main',
        language: 'it',
        vocabulary: {
          names: ['ledger-core'],
          words: commandWordsOf({ languages: ['it', 'en'] }),
        },
        hints: { offered: ['it', 'en'], settled: 'it' },
        isQuiet: true,
        awaited: [],
      },
    ]);
    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(presses).toEqual(['press']);
  });

  it('a tap cancels its capture first, then tells the tap, and never stops a phrase', async () => {
    mount();
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Space', ctrlKey: true, cancelable: true }),
    );
    await settle();
    vi.advanceTimersByTime(TAP_MAX_MS - 1);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', ctrlKey: true }));
    expect(taps).toEqual(['tap-start']);
    await settle();

    expect(callsTo('voice_capture_cancel')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(callsTo('voice_capture_stop')).toEqual([]);
    expect(taps).toEqual(['tap-start', 'tap']);
  });

  it('a key held for the tap limit is push to talk and tells no tap', async () => {
    mount();
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Space', ctrlKey: true, cancelable: true }),
    );
    await settle();
    vi.advanceTimersByTime(TAP_MAX_MS);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', ctrlKey: true }));
    await settle();

    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(taps).toEqual([]);
  });

  it('leaves Control Space to a focused terminal, and hears it again outside', async () => {
    const screen = document.createElement('div');
    screen.className = 'xterm';
    const input = document.createElement('textarea');
    screen.append(input);
    document.body.append(screen);
    mount();
    input.focus();
    const typed = new KeyboardEvent('keydown', {
      code: 'Space',
      ctrlKey: true,
      cancelable: true,
      bubbles: true,
    });
    input.dispatchEvent(typed);
    await settle();

    expect(typed.defaultPrevented).toBe(false);
    expect(presses).toEqual([]);
    expect(callsTo('voice_capture_start')).toEqual([]);

    screen.remove();
    keyDown();
    await becomeHold();
    expect(presses).toEqual(['press']);
  });

  it('opens one capture however long the key repeats', async () => {
    mount();
    keyDown();
    keyDown({ repeat: true });
    keyDown({ repeat: true });
    await settle();

    expect(callsTo('voice_capture_start')).toHaveLength(1);
  });

  it('reads the language at the moment of the press', async () => {
    const { rerender } = mount({ language: 'it' });
    rerender({ isEnabled: true, language: 'de' });
    keyDown();
    await settle();

    expect(callsTo('voice_capture_start')).toEqual([
      {
        windowLabel: 'main',
        language: 'de',
        vocabulary: {
          names: ['ledger-core'],
          words: commandWordsOf({ languages: ['it', 'en'] }),
        },
        hints: { offered: ['it', 'en'], settled: 'it' },
        isQuiet: true,
        awaited: [],
      },
    ]);
  });

  it('stops the capture when the key comes up before the mic has opened', async () => {
    let open: (value: { captureId: string }) => void = () => undefined;
    stubStoryInvoke({
      voice_capture_start: () =>
        new Promise((resolve) => {
          open = resolve;
        }),
      voice_capture_keep: () => null,
      voice_capture_stop: () => null,
    });
    mount();
    keyDown();
    keyUp();
    await settle();

    expect(callsTo('voice_capture_stop')).toEqual([]);

    open({ captureId: 'voice-capture-7' });
    await settle();

    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-7' }]);
  });

  it('stops when the window loses focus while the key is held', async () => {
    mount();
    keyDown();
    await becomeHold();
    window.dispatchEvent(new Event('blur'));
    await settle();

    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-1' }]);
  });

  it('a window that loses focus before the hold throws the sound away', async () => {
    mount();
    keyDown();
    await settle();
    window.dispatchEvent(new Event('blur'));
    await settle();

    expect(callsTo('voice_capture_cancel')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(callsTo('voice_capture_stop')).toEqual([]);
    expect(presses).toEqual([]);
    expect(taps).toEqual([]);
  });

  it('stops when the control key comes up first', async () => {
    mount();
    keyDown();
    await settle();
    keyUp({ code: 'ControlLeft', key: 'Control', ctrlKey: false });
    await settle();

    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-1' }]);
  });

  it('reports a denied mic with its kind, stops nothing, and lets the next press try again', async () => {
    const warn = quietWarn();
    stubStoryInvoke({
      voice_capture_start: () => {
        throw { kind: 'denied', message: 'the microphone is blocked for Goodboy' };
      },
    });
    mount();
    keyDown();
    await settle();
    keyUp();
    await settle();

    expect(faults.map((fault) => fault.kind)).toEqual(['denied']);
    expect(callsTo('voice_capture_stop')).toEqual([]);

    stubStoryInvoke({
      voice_capture_start: () => ({ captureId: 'voice-capture-2' }),
      voice_capture_keep: () => null,
      voice_capture_stop: () => null,
    });
    keyDown();
    await settle();
    keyUp();
    await settle();

    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-2' }]);
    warn.mockRestore();
  });

  it('reports a window that is not the mic owner as busy', async () => {
    const warn = quietWarn();
    stubStoryInvoke({
      voice_capture_start: () => {
        throw { kind: 'busy_in_other_window', message: 'another window is using the microphone' };
      },
    });
    mount();
    keyDown();
    await becomeHold();

    expect(faults.map((fault) => fault.kind)).toEqual(['busy_in_other_window']);
    warn.mockRestore();
  });

  it('reports a stop that Rust refuses', async () => {
    stubStoryInvoke({
      voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
      voice_capture_keep: () => null,
      voice_capture_stop: () => {
        throw { kind: 'unknown_capture', message: 'this capture is not live' };
      },
    });
    mount();
    keyDown();
    await settle();
    keyUp();
    await settle();

    expect(faults.map((fault) => fault.kind)).toEqual(['unknown_capture']);
  });

  it('cancels a capture that is live when the window lets go of the key handler', async () => {
    const { unmount } = mount();
    keyDown();
    await settle();
    unmount();
    await settle();

    expect(callsTo('voice_capture_cancel')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(callsTo('voice_capture_stop')).toEqual([]);
  });

  it('does nothing while it is off, and after it is unmounted', async () => {
    const { unmount } = mount({ isEnabled: false });
    keyDown();
    await settle();
    unmount();
    keyDown();
    await settle();

    expect(callsTo('voice_capture_start')).toEqual([]);
  });

  it('an abort during a short hold forgets the press, so the quick release is not a tap', async () => {
    mount();
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Space', ctrlKey: true, cancelable: true }),
    );
    await settle();
    vi.advanceTimersByTime(100);
    voiceTalkPort.hold?.abort();
    vi.advanceTimersByTime(100);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', ctrlKey: true }));
    await settle();

    expect(taps).toEqual([]);
    expect(callsTo('voice_capture_cancel')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(callsTo('voice_capture_stop')).toEqual([]);
  });

  it('the press after an abort is a normal push to talk', async () => {
    mount();
    keyDown();
    await becomeHold();
    voiceTalkPort.hold?.abort();
    keyUp();
    await settle();
    stubStoryInvoke({
      voice_capture_start: () => ({ captureId: 'voice-capture-2' }),
      voice_capture_keep: () => null,
      voice_capture_stop: () => null,
      voice_capture_cancel: () => null,
    });

    keyDown();
    await settle();
    keyUp();
    await settle();

    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-2' }]);
    expect(taps).toEqual([]);
    expect(presses).toEqual(['press', 'press']);
  });

  it('a press while an aborted capture is still opening waits for it and then opens its own', async () => {
    const opens: Array<(value: { captureId: string }) => void> = [];
    stubStoryInvoke({
      voice_capture_start: () =>
        new Promise((resolve) => {
          opens.push(resolve);
        }),
      voice_capture_keep: () => null,
      voice_capture_stop: () => null,
      voice_capture_cancel: () => null,
    });
    mount();
    keyDown();
    await becomeHold();
    voiceTalkPort.hold?.abort();
    keyUp();
    keyDown();
    await settle();
    expect(opens).toHaveLength(1);

    opens[0]?.({ captureId: 'voice-capture-1' });
    await settle();
    await settle();
    expect(callsTo('voice_capture_cancel')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(opens).toHaveLength(2);

    opens[1]?.({ captureId: 'voice-capture-2' });
    await settle();
    keyUp();
    await settle();

    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-2' }]);
  });
});
