// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../../store/storyHarness';
import { warmCommandWords } from '../../warmCommandWords';
import { TAP_MAX_MS } from '../../tapOrHoldOf';
import { useVoiceTalkKey } from '.';

type Handler = (event: { readonly payload: unknown }) => void;

type Bridge = {
  handlers: Array<(event: { readonly payload: unknown }) => void>;
};

const bridge = vi.hoisted((): Bridge => ({ handlers: [] }));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({
    listen: async (event: string, handler: Handler) => {
      if (event === 'voice-fn-hold') {
        bridge.handlers.push(handler);
      }
      return () => {
        bridge.handlers = bridge.handlers.filter((candidate) => candidate !== handler);
      };
    },
  }),
}));
vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

const callsTo = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).map((call) => call[1]);

const settle = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

type PhaseParams = {
  readonly phase: string;
};

const fnPhase = ({ phase }: PhaseParams): void => {
  act(() => {
    for (const handler of bridge.handlers) {
      handler({ payload: { phase } });
    }
  });
};

const presses: string[] = [];
const taps: string[] = [];

const mount = () =>
  renderHook(() =>
    useVoiceTalkKey({
      windowLabel: 'main',
      language: 'it',
      getVocabulary: () => ['ledger-core'],
      getLanguageHints: () => ({ offered: ['it', 'en'], settled: 'it' }),
      isEnabled: true,
      onPress: () => presses.push('press'),
      onTap: () => taps.push('tap'),
      onFault: () => undefined,
    }),
  );

const listened = async (): Promise<void> => {
  await settle();
  expect(bridge.handlers).toHaveLength(1);
};

beforeEach(async () => {
  await warmCommandWords();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  resetStorySpies();
  bridge.handlers = [];
  presses.length = 0;
  taps.length = 0;
  Reflect.set(window, '__TAURI_INTERNALS__', {});
  stubStoryInvoke({
    voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
    voice_capture_keep: () => null,
    voice_capture_stop: () => null,
    voice_capture_cancel: () => null,
  });
});

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('useVoiceTalkKey with fn', () => {
  it('holds fn to talk and stops the capture when fn comes up', async () => {
    mount();
    await listened();
    fnPhase({ phase: 'down' });
    await settle();
    vi.advanceTimersByTime(TAP_MAX_MS);
    await settle();
    fnPhase({ phase: 'up' });
    await settle();

    expect(callsTo('voice_capture_start')).toHaveLength(1);
    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(presses).toEqual(['press']);
  });

  it('a tap of fn does nothing: no listening toggle, and its sound is thrown away', async () => {
    mount();
    await listened();
    fnPhase({ phase: 'down' });
    await settle();
    vi.advanceTimersByTime(TAP_MAX_MS - 1);
    fnPhase({ phase: 'up' });
    await settle();

    expect(taps).toEqual([]);
    expect(presses).toEqual([]);
    expect(callsTo('voice_capture_cancel')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(callsTo('voice_capture_keep')).toEqual([]);
    expect(callsTo('voice_capture_stop')).toEqual([]);
  });

  it('fn with an arrow breaks the hold, cancels and sends nothing', async () => {
    mount();
    await listened();
    fnPhase({ phase: 'down' });
    await settle();
    vi.advanceTimersByTime(2000);
    await settle();
    fnPhase({ phase: 'broken' });
    await settle();
    fnPhase({ phase: 'up' });
    await settle();

    expect(callsTo('voice_capture_cancel')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(callsTo('voice_capture_stop')).toEqual([]);
  });

  it('losing focus while fn is held cancels the capture', async () => {
    mount();
    await listened();
    fnPhase({ phase: 'down' });
    await settle();
    vi.advanceTimersByTime(2000);
    await settle();
    window.dispatchEvent(new Event('blur'));
    await settle();

    expect(callsTo('voice_capture_cancel')).toEqual([{ captureId: 'voice-capture-1' }]);
  });

  it('stops hearing fn once it is unmounted', async () => {
    const { unmount } = mount();
    await listened();
    unmount();
    await settle();

    expect(bridge.handlers).toHaveLength(0);
  });
});
