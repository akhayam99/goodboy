// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { VoiceHeard } from '../../../../store/slices/voice/state';
import { dictationFields } from '../../../../shared/dictation/dictationFields';
import { hearDictation } from '../../hearDictation';
import { loadVoiceEngine } from '../../loadVoiceEngine';
import { LISTEN_NOTES } from '../../listening/listenNotes';
import { HOLD_MAX_MS, HOLD_WARN_MS, TAP_MAX_MS } from '../../tapOrHoldOf';
import { useCardState } from '../useCardState';
import { useVoiceControl } from '.';

type Handler = (event: { readonly payload: unknown }) => void;

type Bridge = {
  handlers: Array<(event: { readonly payload: unknown }) => void>;
};

const bridge = vi.hoisted((): Bridge => ({ handlers: [] }));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({
    label: 'main',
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
vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({
    label: 'main',
    isFocused: async () => true,
    onFocusChanged: async () => () => undefined,
  }),
}));
vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

const ANSWERED: VoiceHeard = {
  id: 'turn-one',
  captureId: null,
  said: 'what is waiting',
  pendingWords: '',
  source: 'voice',
  language: 'en',
  verdict: 'unheard',
  error: null,
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
  await loadVoiceEngine();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  await resetStoryStore();
  bridge.handlers = [];
  Reflect.set(window, '__TAURI_INTERNALS__', {});
  stubStoryInvoke({
    voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
    voice_capture_keep: () => null,
    voice_capture_stop: () => null,
    voice_capture_cancel: () => null,
    voice_engine_warm: () => null,
    voice_reply_stop: () => null,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
  document.body.replaceChildren();
});

const callsTo = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).map((call) => call[1]);

const pass = (ms: number): Promise<void> =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

const fn = async (phase: 'down' | 'up' | 'broken'): Promise<void> => {
  act(() => {
    for (const handler of bridge.handlers) {
      handler({ payload: { phase } });
    }
  });
  await pass(0);
};

const mount = async () => {
  const card = renderHook(() => {
    useVoiceControl();
    return useCardState();
  });
  await pass(0);
  expect(bridge.handlers).toHaveLength(1);
  return card;
};

const kindOf = (card: Awaited<ReturnType<typeof mount>>): string => card.result.current.wanted.kind;

describe('fn with another key', () => {
  it('throws the sound away, shows no card, and still ends the voice at the press', async () => {
    const card = await mount();
    act(() => store.getState().voiceReplyBegin({ replyId: 'reply-one', key: 'answer:one' }));

    await fn('down');
    expect(callsTo('voice_capture_start')).toEqual([expect.objectContaining({ isQuiet: true })]);
    expect(callsTo('voice_reply_stop')).toHaveLength(1);
    expect(store.getState().voiceReplySpeaking).toBeNull();
    expect(kindOf(card)).toBe('none');
    expect(store.getState().voiceMic).toBe('ready');
    await pass(TAP_MAX_MS - 1);
    await fn('broken');
    await pass(TAP_MAX_MS * 2);

    expect(callsTo('voice_capture_cancel')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(callsTo('voice_capture_keep')).toEqual([]);
    expect(store.getState().voiceMic).toBe('ready');
    expect(kindOf(card)).toBe('none');
  });

  it('shows nothing for a tap of fn alone', async () => {
    const card = await mount();

    await fn('down');
    await fn('up');
    await pass(TAP_MAX_MS * 2);

    expect(callsTo('voice_capture_cancel')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(callsTo('voice_capture_stop')).toEqual([]);
    expect(store.getState().voiceHeard).toBeNull();
    expect(kindOf(card)).toBe('none');
  });

  it.each(['denied', 'model_downloading', 'failed'])(
    'says nothing when the early microphone fails with %s',
    async (kind) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      stubStoryInvoke({
        voice_capture_start: () => {
          throw { kind, message: 'the microphone did not open' };
        },
      });
      const card = await mount();

      await fn('down');
      await fn('up');

      expect(store.getState().voiceMic).toBe('ready');
      expect(kindOf(card)).toBe('none');
      warn.mockRestore();
    },
  );
});

const spaceKey = async (type: 'keydown' | 'keyup'): Promise<void> => {
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent(type, { code: 'Space', ctrlKey: true, cancelable: true }),
    );
  });
  await pass(0);
};

describe('a hold of Control Space', () => {
  it('opens the microphone at once and shows the card at the tap time', async () => {
    const card = await mount();
    act(() => store.getState().voiceReplyBegin({ replyId: 'reply-one', key: 'answer:one' }));

    await spaceKey('keydown');
    expect(callsTo('voice_capture_start')).toEqual([expect.objectContaining({ isQuiet: true })]);
    expect(callsTo('voice_reply_stop')).toHaveLength(1);
    expect(kindOf(card)).toBe('none');
    await pass(TAP_MAX_MS);

    expect(callsTo('voice_capture_keep')).toEqual([{ captureId: 'voice-capture-1', awaited: [] }]);
    expect(callsTo('voice_reply_stop')).toHaveLength(1);
    expect(kindOf(card)).toBe('listening');
    await spaceKey('keyup');
    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-1' }]);
  });
});

describe('a hold of fn', () => {
  it('counts from the press, not from the moment the card shows', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(5_000);
    await mount();

    await fn('down');
    now.mockReturnValue(5_000 + TAP_MAX_MS);
    await pass(TAP_MAX_MS);

    expect(store.getState().voiceHeard).toMatchObject({
      verdict: 'listening',
      startedAtMs: 5_000,
    });
    now.mockRestore();
  });

  it('stops the voice at the press, and shows the card at the tap time', async () => {
    const card = await mount();
    act(() => store.getState().voiceReplyBegin({ replyId: 'reply-one', key: 'answer:one' }));

    await fn('down');
    expect(callsTo('voice_capture_start')).toHaveLength(1);
    expect(callsTo('voice_reply_stop')).toHaveLength(1);
    await pass(TAP_MAX_MS);

    expect(callsTo('voice_capture_start')).toHaveLength(1);
    expect(callsTo('voice_capture_keep')).toEqual([{ captureId: 'voice-capture-1', awaited: [] }]);
    expect(callsTo('voice_reply_stop')).toHaveLength(1);
    expect(kindOf(card)).toBe('listening');
    await fn('up');
    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-1' }]);
  });

  it('opens the microphone again and says why when the early one was refused', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    stubStoryInvoke({
      voice_capture_start: () => {
        throw { kind: 'denied', message: 'the microphone is blocked for Goodboy' };
      },
      voice_engine_warm: () => null,
    });
    await mount();

    await fn('down');
    await pass(TAP_MAX_MS);

    expect(callsTo('voice_capture_start')).toEqual([
      expect.objectContaining({ isQuiet: true }),
      expect.objectContaining({ isQuiet: false }),
    ]);
    expect(store.getState().voiceMic).toBe('blocked');
    warn.mockRestore();
  });

  it.each(['broken', 'blur'] as const)(
    'leaves no card behind when it ends with %s',
    async (end) => {
      const card = await mount();
      await fn('down');
      await pass(2_000);

      if (end === 'broken') {
        await fn('broken');
      } else {
        act(() => {
          window.dispatchEvent(new Event('blur'));
        });
        await pass(0);
      }

      expect(callsTo('voice_capture_cancel')).toEqual([{ captureId: 'voice-capture-1' }]);
      expect(store.getState().voiceHeard).toBeNull();
      expect(kindOf(card)).toBe('none');
    },
  );

  it('puts back the card that was there before a cancelled hold', async () => {
    const card = await mount();
    act(() => store.getState().voiceShowHeard({ heard: ANSWERED }));

    await fn('down');
    await pass(2_000);
    expect(kindOf(card)).toBe('listening');
    await fn('broken');

    expect(kindOf(card)).toBe('unheard');
  });

  it('closes the dictation of a cancelled hold and leaves the field as it was', async () => {
    const field = document.createElement('textarea');
    field.setAttribute('data-dictation-id', 'ask-one');
    field.value = 'Ship ledger-core';
    document.body.append(field);
    dictationFields.set('ask-one', {
      name: 'Ask',
      getValue: () => field.value,
      getPlace: () => '',
      setValue: ({ value }) => {
        field.value = value;
      },
    });
    await mount();
    field.focus();

    await fn('down');
    await pass(2_000);
    expect(store.getState().voiceDictation?.fieldId).toBe('ask-one');
    await fn('broken');

    expect(store.getState().voiceDictation).toBeNull();
    expect(field.value).toBe('Ship ledger-core');
    dictationFields.delete('ask-one');
  });

  it('says that a phrase still being written was dropped by a dictation', async () => {
    const field = document.createElement('textarea');
    field.setAttribute('data-dictation-id', 'ask-one');
    document.body.append(field);
    dictationFields.set('ask-one', {
      name: 'Ask',
      getValue: () => field.value,
      getPlace: () => '',
      setValue: () => undefined,
    });
    const card = await mount();
    await fn('down');
    await pass(TAP_MAX_MS * 2);
    await fn('up');
    field.focus();

    await fn('down');
    await pass(TAP_MAX_MS);

    expect(card.result.current.wanted).toMatchObject({ line: LISTEN_NOTES.dropped });
    dictationFields.delete('ask-one');
  });

  it('closes a dictation whose words are not written yet before a spoken hold', async () => {
    const field = document.createElement('textarea');
    field.setAttribute('data-dictation-id', 'ask-one');
    field.value = 'Ship ledger-core';
    document.body.append(field);
    dictationFields.set('ask-one', {
      name: 'Ask',
      getValue: () => field.value,
      getPlace: () => '',
      setValue: ({ value }) => {
        field.value = value;
      },
    });
    const card = await mount();
    field.focus();
    await fn('down');
    await pass(TAP_MAX_MS * 2);
    await fn('up');
    act(() =>
      hearDictation({
        transcript: {
          captureId: 'voice-capture-1',
          committed: 'on Friday',
          pendingWords: '',
          language: 'en',
          isFinal: false,
        },
        getState: store.getState,
      }),
    );
    expect(field.value).toBe('Ship ledger-core on Friday');
    field.blur();

    await fn('down');
    await pass(TAP_MAX_MS);

    expect(store.getState().voiceDictation).toBeNull();
    expect(field.value).toBe('Ship ledger-core');
    expect(card.result.current.wanted).toMatchObject({
      kind: 'live',
      note: LISTEN_NOTES.dropped,
    });
    dictationFields.delete('ask-one');
  });

  it('says on the card that a long hold ends, then sends it by itself', async () => {
    const card = await mount();

    await fn('down');
    await pass(HOLD_WARN_MS);
    expect(card.result.current.wanted).toMatchObject({ note: LISTEN_NOTES.holdEnds });
    expect(callsTo('voice_capture_stop')).toEqual([]);
    await pass(HOLD_MAX_MS - HOLD_WARN_MS);

    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-1' }]);
    expect(store.getState().voiceListenNote).toBeNull();
    await fn('up');
    expect(callsTo('voice_capture_stop')).toHaveLength(1);
    expect(callsTo('voice_capture_cancel')).toEqual([]);
  });

  it('says that a long hold ends while the person dictates, before a word is lost', async () => {
    const card = await mount();
    const field = document.createElement('textarea');
    field.setAttribute('aria-label', 'Note for Harborline');
    document.body.append(field);
    field.focus();

    await fn('down');
    await pass(HOLD_WARN_MS);

    expect(store.getState().voiceDictation).not.toBeNull();
    expect(card.result.current.wanted).toMatchObject({
      kind: 'notice',
      line: LISTEN_NOTES.holdEnds,
    });
    await pass(HOLD_MAX_MS - HOLD_WARN_MS);
    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-1' }]);
  });

  it('says that a phrase still being written was dropped by a second quick hold', async () => {
    const card = await mount();
    await fn('down');
    await pass(TAP_MAX_MS * 2);
    await fn('up');
    expect(store.getState().voiceListenNote).toBeNull();

    await fn('down');
    await pass(TAP_MAX_MS);

    expect(card.result.current.wanted).toMatchObject({ note: LISTEN_NOTES.dropped });
  });
});
