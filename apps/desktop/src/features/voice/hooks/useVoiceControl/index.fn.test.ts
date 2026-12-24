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
import { loadVoiceEngine } from '../../loadVoiceEngine';
import { TAP_MAX_MS } from '../../tapOrHoldOf';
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
  it('opens no microphone, shows no card and lets the voice read on', async () => {
    const card = await mount();
    act(() => store.getState().voiceReplyBegin({ replyId: 'reply-one', key: 'answer:one' }));

    await fn('down');
    expect(kindOf(card)).toBe('none');
    await pass(TAP_MAX_MS - 1);
    await fn('broken');
    await pass(TAP_MAX_MS * 2);

    expect(callsTo('voice_capture_start')).toEqual([]);
    expect(callsTo('voice_reply_stop')).toEqual([]);
    expect(store.getState().voiceReplySpeaking?.replyId).toBe('reply-one');
    expect(store.getState().voiceMic).toBe('ready');
    expect(kindOf(card)).toBe('none');
  });

  it('does nothing for a tap of fn alone', async () => {
    const card = await mount();

    await fn('down');
    await fn('up');
    await pass(TAP_MAX_MS * 2);

    expect(callsTo('voice_capture_start')).toEqual([]);
    expect(kindOf(card)).toBe('none');
  });
});

describe('a hold of fn', () => {
  it('starts the phrase after the tap time, and only then stops the voice', async () => {
    const card = await mount();
    act(() => store.getState().voiceReplyBegin({ replyId: 'reply-one', key: 'answer:one' }));

    await fn('down');
    await pass(TAP_MAX_MS);

    expect(callsTo('voice_capture_start')).toHaveLength(1);
    expect(callsTo('voice_reply_stop')).toHaveLength(1);
    expect(kindOf(card)).toBe('listening');
    await fn('up');
    expect(callsTo('voice_capture_stop')).toEqual([{ captureId: 'voice-capture-1' }]);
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
});
