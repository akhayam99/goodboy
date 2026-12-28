// @vitest-environment happy-dom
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

import { act, cleanup, fireEvent, renderHook } from '@testing-library/react';
import type { VoiceHistorySource, VoiceTurnItem } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../../store/storyHarness';
import { SETTING_VOICE_REPLY } from '../../../settings/settings';
import { closeCard } from '../../closeCard';
import { startListening } from '../../listening/startListening';
import { hearReplyState } from '../../reply/hearReplyState';
import type { ReplySpeech } from '../../reply/replyTypes';
import { aReplyVoice } from '../../testing/aReplyVoice';
import { turnEntryOf } from '../../turnEntryOf';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';
import { useReplyEscape } from '../useReplyEscape';
import { useReplyVoices } from '../useReplyVoices';
import { useSpokenReply } from '.';

type Handler = (event: { readonly payload: unknown }) => void;

type Bridge = {
  readonly handlers: Map<string, Handler>;
};

const bridge = vi.hoisted((): Bridge => ({ handlers: new Map() }));

vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({
    label: 'main',
    listen: async (event: string, handler: Handler) => {
      bridge.handlers.set(event, handler);
      return () => bridge.handlers.delete(event);
    },
  }),
}));

const A = aSession({ goal: 'Refund the duplicate payout' });
const LISTEN = 'voice-listen-1';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type StubParams = {
  readonly speak: () => unknown;
  readonly stop?: () => unknown;
};

const stubVoice = ({ speak, stop = () => null }: StubParams): void =>
  stubStoryInvoke({
    voice_engine_warm: () => null,
    voice_listen_start: () => ({ listenId: LISTEN }),
    voice_listen_pause: () => null,
    voice_listen_resume: () => null,
    voice_listen_stop: () => null,
    voice_reply_speak: speak,
    voice_reply_stop: stop,
    voice_reply_status: () => ({ support: 'supported', voices: [] }),
  });

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await resetStoryStore();
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  stubVoice({ speak: () => null });
  store.setState((state) => ({
    sessions: [A],
    currentSessionId: A.id,
    currentWorkspaceId: A.workspaceId,
    settings: { ...state.settings, [SETTING_VOICE_REPLY]: 'true' },
    voiceReplyVoices: {
      isSupported: true,
      voices: [
        aReplyVoice({ language: 'en', state: 'ready' }),
        aReplyVoice({ language: 'it', state: 'ready' }),
      ],
    },
  }));
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

const callsTo = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).map((call) => call[1]);

const spokenTexts = (): ReadonlyArray<unknown> =>
  callsTo('voice_reply_speak').map((args) =>
    typeof args === 'object' && args !== null ? Reflect.get(args, 'text') : null,
  );

const settle = (): Promise<void> =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });

type AnswerParams = {
  readonly id: string;
  readonly markdown: string;
  readonly source?: VoiceHistorySource;
  readonly language?: string;
  readonly items?: ReadonlyArray<VoiceTurnItem>;
};

const writeAnswer = ({ id, markdown, source = 'voice', language = 'en', items }: AnswerParams) => {
  const said = 'Harborline Northwind Acme Cascadia ledger-core';
  const turn = turnEntryOf({
    id,
    said,
    source,
    languages: [language],
    outcome: 'Answered',
    status: 'done',
    steps: [],
    items: items ?? [{ kind: 'answer', markdown, refs: [], asOf: null }],
    workspaceId: voiceWorkspaceOf({ state: store.getState() }),
    createdAt: '2026-12-18T10:00:00.000Z',
  });
  store.setState((state) => ({
    voiceTurns: { ...state.voiceTurns, [id]: turn },
    voiceTurnIds: [id, ...state.voiceTurnIds.filter((known) => known !== id)],
  }));
};

const hearPhrase = ({ id, source = 'voice', language = 'en' }: Omit<AnswerParams, 'markdown'>) =>
  store.setState({
    voiceHeard: {
      id,
      captureId: null,
      said: 'Harborline Northwind Acme Cascadia ledger-core',
      pendingWords: '',
      source,
      language,
      verdict: 'planned',
      error: null,
    },
  });

const answer = async (params: AnswerParams): Promise<void> => {
  act(() => {
    writeAnswer(params);
    hearPhrase(params);
  });
  await settle();
};

const tell = (state: ReplySpeech['state']): void => {
  const replyId = store.getState().voiceReplySpeaking?.replyId ?? 'gone';
  act(() => hearReplyState({ speech: { replyId, state }, getState: store.getState }));
};

const isSpeaking = (): boolean => store.getState().voiceReplySpeaking !== null;

const startSpeaking = async (): Promise<void> => {
  await answer({ id: 'one', markdown: 'Two sessions need you.' });
  expect(isSpeaking()).toBe(true);
};

const expectStopped = async (): Promise<void> => {
  await settle();
  expect(isSpeaking()).toBe(false);
  expect(callsTo('voice_reply_stop')).toEqual([{ windowLabel: 'main' }]);
};

describe('what is read aloud', () => {
  it('reads the answer of a spoken phrase in its language', async () => {
    renderHook(() => useSpokenReply());
    await answer({ id: 'one', markdown: 'Due sessioni ti aspettano.', language: 'it' });

    expect(callsTo('voice_reply_speak')).toEqual([
      {
        windowLabel: 'main',
        replyId: store.getState().voiceReplySpeaking?.replyId,
        language: 'it',
        text: 'Due sessioni ti aspettano.',
        isAsk: false,
      },
    ]);
  });

  it('reads an Italian answer with the Italian voice when the phrase was marked English', async () => {
    renderHook(() => useSpokenReply());
    await answer({
      id: 'one',
      markdown: 'Non ancora: due sessioni ti aspettano e tutto il resto è pronto.',
      language: 'en',
    });

    expect(callsTo('voice_reply_speak')[0]).toMatchObject({ language: 'it' });
  });

  it('never reads the answer of a typed phrase', async () => {
    renderHook(() => useSpokenReply());
    await answer({ id: 'one', markdown: 'Two sessions need you.', source: 'typed' });

    expect(spokenTexts()).toEqual([]);
  });

  it('never reads an answer that is only code or a list', async () => {
    renderHook(() => useSpokenReply());
    await answer({ id: 'one', markdown: '- ledger-core\n- payments-api' });

    expect(spokenTexts()).toEqual([]);
  });

  it('stays silent in a language with no voice', async () => {
    renderHook(() => useSpokenReply());
    await answer({ id: 'one', markdown: 'Dos sesiones te esperan.', language: 'es' });

    expect(spokenTexts()).toEqual([]);
  });

  it('reads the question of a choice', async () => {
    renderHook(() => useSpokenReply());
    await answer({
      id: 'one',
      markdown: '',
      items: [
        { kind: 'choice', question: 'Which one?', options: ['Acme', 'Northwind'], picked: null },
      ],
    });

    expect(spokenTexts()).toEqual(['Which one?']);
    expect(callsTo('voice_reply_speak')[0]).toMatchObject({ isAsk: true });
  });

  it('reads a confirm of a spoken phrase, and nothing for a typed one', async () => {
    const kit = voiceTestKit({ store });
    renderHook(() => useSpokenReply());
    const ask = async (source: VoiceHistorySource): Promise<void> => {
      act(() => hearPhrase({ id: `phrase-${source}`, source, language: 'it' }));
      await act(async () => {
        await store.getState().startPlan({
          utterance: 'send it',
          source,
          ports: kit.ports,
          steps: [{ commandId: 'test.send', args: { sessionId: A.id } }],
        });
      });
      await settle();
    };

    await ask('typed');
    expect(store.getState().voicePlan?.status).toBe('needs');
    expect(spokenTexts()).toEqual([]);
    await ask('voice');

    expect(callsTo('voice_reply_speak')).toHaveLength(1);
    expect(callsTo('voice_reply_speak')[0]).toMatchObject({
      language: 'it',
      text: 'Lo mando?',
      isAsk: true,
    });
  });

  it('reads the answer that comes after its own question', async () => {
    renderHook(() => useSpokenReply());
    await answer({
      id: 'one',
      markdown: '',
      items: [
        { kind: 'choice', question: 'Which one?', options: ['Acme', 'Northwind'], picked: null },
      ],
    });
    tell('finished');
    act(() => writeAnswer({ id: 'one', markdown: 'Acme has two open pull requests.' }));
    await settle();

    expect(spokenTexts()).toEqual(['Which one?', 'Acme has two open pull requests.']);
  });

  it('reads the answer of the turn that a spoken yes let through', async () => {
    renderHook(() => useSpokenReply());
    act(() => {
      writeAnswer({ id: 'asked', markdown: 'There are 14 worktrees.' });
      hearPhrase({ id: 'yes' });
      store.setState((state) => ({
        voiceHeard:
          state.voiceHeard === null ? null : { ...state.voiceHeard, answersTurnId: 'asked' },
      }));
    });
    await settle();

    expect(spokenTexts()).toEqual(['There are 14 worktrees.']);
  });

  it('says in the language of the phrase that it failed or was not understood', async () => {
    renderHook(() => useSpokenReply());
    act(() => {
      hearPhrase({ id: 'one', language: 'it' });
      store.setState((state) => ({
        voiceHeard:
          state.voiceHeard === null ? null : { ...state.voiceHeard, verdict: 'notUnderstood' },
      }));
    });
    await settle();
    tell('finished');
    act(() => {
      hearPhrase({ id: 'two' });
      store.setState((state) => ({
        voiceHeard: state.voiceHeard === null ? null : { ...state.voiceHeard, verdict: 'failed' },
      }));
    });
    await settle();

    expect(spokenTexts()).toEqual(['Non ho capito.', "That didn't work."]);
  });

  it('stays silent for a confirm in a language with no voice, and never borrows another', async () => {
    const kit = voiceTestKit({ store });
    renderHook(() => useSpokenReply());
    act(() => hearPhrase({ id: 'one', language: 'de' }));
    await act(async () => {
      await store.getState().startPlan({
        utterance: 'send it',
        source: 'voice',
        ports: kit.ports,
        steps: [{ commandId: 'test.send', args: { sessionId: A.id } }],
      });
    });
    await settle();

    expect(store.getState().voicePlan?.status).toBe('needs');
    expect(spokenTexts()).toEqual([]);
  });

  it('reads a turn once, also when it is written again', async () => {
    renderHook(() => useSpokenReply());
    await startSpeaking();
    tell('finished');
    act(() => {
      store.setState({ voiceHeard: null });
    });
    await answer({ id: 'one', markdown: 'Two sessions need you.' });
    act(() => writeAnswer({ id: 'one', markdown: 'Three sessions need you.' }));
    await settle();

    expect(spokenTexts()).toEqual(['Two sessions need you.']);
  });

  it('never reads a late answer of an older turn', async () => {
    renderHook(() => useSpokenReply());
    act(() => hearPhrase({ id: 'older' }));
    act(() => hearPhrase({ id: 'newer' }));
    act(() => writeAnswer({ id: 'older', markdown: 'Nothing is waiting.' }));
    await settle();

    expect(spokenTexts()).toEqual([]);
  });

  it('never reads an answer that was there before the switch went on', async () => {
    store.setState((state) => ({
      settings: { ...state.settings, [SETTING_VOICE_REPLY]: 'false' },
    }));
    renderHook(() => useSpokenReply());
    await answer({ id: 'one', markdown: 'Two sessions need you.' });
    act(() => {
      store.setState((state) => ({
        settings: { ...state.settings, [SETTING_VOICE_REPLY]: 'true' },
      }));
    });
    await settle();

    expect(spokenTexts()).toEqual([]);
  });
});

describe('what stops the voice', () => {
  it('stops with Esc in the chat and keeps listening on', async () => {
    renderHook(() => useSpokenReply());
    renderHook(() => useReplyEscape());
    await act(() => startListening({ getState: store.getState }));
    await startSpeaking();

    act(() => {
      fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    });

    await expectStopped();
    expect(store.getState().voiceListening).not.toBeNull();
  });

  it('can be stopped again when the first stop failed', async () => {
    renderHook(() => useSpokenReply());
    renderHook(() => useReplyEscape());
    await startSpeaking();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const stop = vi.fn().mockRejectedValueOnce(new Error('no answer')).mockResolvedValue(null);
    stubVoice({ speak: () => null, stop });
    const pressEsc = () =>
      act(() => {
        fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
      });

    pressEsc();
    await settle();
    expect(isSpeaking()).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);

    pressEsc();
    await settle();
    expect(stop).toHaveBeenCalledTimes(2);
    expect(isSpeaking()).toBe(false);
  });

  it('stops when the card closes', async () => {
    renderHook(() => useSpokenReply());
    await startSpeaking();

    act(() =>
      closeCard({
        getState: store.getState,
        view: { kind: 'answer', id: 'one', markdown: 'Two sessions need you.' },
      }),
    );

    await expectStopped();
  });

  it('stops when a new phrase starts, spoken or typed', async () => {
    renderHook(() => useSpokenReply());
    await startSpeaking();

    act(() => hearPhrase({ id: 'two', source: 'typed' }));

    await expectStopped();
  });

  it('stops when listening is turned on', async () => {
    renderHook(() => useSpokenReply());
    await startSpeaking();

    await act(() => startListening({ getState: store.getState }));

    await expectStopped();
  });

  it('stops when the switch goes off', async () => {
    renderHook(() => useSpokenReply());
    await startSpeaking();

    act(() => {
      store.setState((state) => ({
        settings: { ...state.settings, [SETTING_VOICE_REPLY]: 'false' },
      }));
    });

    await expectStopped();
  });

  it('stops when the window goes', async () => {
    const { unmount } = renderHook(() => useSpokenReply());
    await startSpeaking();

    unmount();

    await expectStopped();
  });
});

describe('the microphone while the voice speaks', () => {
  it('pauses first, stays paused, and comes back when the voice ends', async () => {
    renderHook(() => useSpokenReply());
    await act(() => startListening({ getState: store.getState }));
    await startSpeaking();

    const order = storySpies.tauriInvoke.mock.calls.map((call) => call[0]);
    expect(order.indexOf('voice_listen_pause')).toBeGreaterThan(-1);
    expect(order.indexOf('voice_listen_pause')).toBeLessThan(order.indexOf('voice_reply_speak'));
    tell('speaking');
    await settle();
    expect(callsTo('voice_listen_resume')).toEqual([]);

    tell('finished');
    await settle();

    expect(callsTo('voice_listen_resume')).toEqual([{ windowLabel: 'main', listenId: LISTEN }]);
    expect(isSpeaking()).toBe(false);
  });

  it('comes back when the voice fails, and stays silent about it', async () => {
    stubVoice({
      speak: () => {
        throw new Error('no voice');
      },
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    renderHook(() => useSpokenReply());
    await act(() => startListening({ getState: store.getState }));
    await answer({ id: 'one', markdown: 'Two sessions need you.' });
    await settle();

    expect(isSpeaking()).toBe(false);
    expect(callsTo('voice_listen_resume')).toHaveLength(1);
    expect(callsTo('voice_reply_status')).toHaveLength(1);
    warn.mockRestore();
  });

  it('ignores the end of an older reply', async () => {
    renderHook(() => useSpokenReply());
    await startSpeaking();

    act(() =>
      hearReplyState({
        speech: { replyId: 'older', state: 'finished' },
        getState: store.getState,
      }),
    );

    expect(isSpeaking()).toBe(true);
  });
});

describe('a call that uses the microphone', () => {
  const refuse = (): void => {
    const replyId = store.getState().voiceReplySpeaking?.replyId ?? 'gone';
    act(() =>
      bridge.handlers.get('voice-reply-state')?.({
        payload: { replyId, state: 'stopped', reason: 'mic_taken' },
      }),
    );
  };

  it('ends the reply when the app says so, keeps the answer, and gives the mic back', async () => {
    Reflect.set(window, '__TAURI_INTERNALS__', {});
    renderHook(() => useReplyVoices());
    await settle();
    Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
    renderHook(() => useSpokenReply());
    await act(() => startListening({ getState: store.getState }));
    await startSpeaking();
    const reads = callsTo('voice_reply_status').length;

    refuse();
    await settle();

    expect(isSpeaking()).toBe(false);
    expect(store.getState().voiceTurns['one']?.items).toEqual([
      { kind: 'answer', markdown: 'Two sessions need you.', refs: [], asOf: null },
    ]);
    expect(callsTo('voice_listen_resume')).toEqual([{ windowLabel: 'main', listenId: LISTEN }]);
    expect(callsTo('voice_reply_status')).toHaveLength(reads);
  });
});
