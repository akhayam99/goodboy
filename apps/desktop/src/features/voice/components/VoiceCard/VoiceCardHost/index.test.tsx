// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aSession } from '@goodboy/types/testing';
import { modelStatusOf } from '../../../../../shared/speechModel/testing/modelStatusOf';
import { OVERLAY_SELECTOR } from '../../../../../shared/keyboard/overlaySelector';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import type { VoiceHeard } from '../../../../../store/slices/voice/state';
import { SETTING_VOICE_REPLY } from '../../../../settings/settings';
import { STORAGE_KEYS } from '../../../../../shared/lib/storage-keys';
import { LISTEN_NOTES } from '../../../listening/listenNotes';
import { firstListenNote } from '../../../listening/firstListenNote';
import { warmVoiceCard } from '../../../testing/warmVoiceCard';
import { turnEntryOf } from '../../../turnEntryOf';
import { VoiceAnywhere } from '../../VoiceAnywhere';
import { VoiceCardHost } from '.';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
  await warmVoiceCard();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({ voice_engine_warm: () => undefined });
  store.setState({ sessions: [A], currentSessionId: A.id, currentWorkspaceId: A.workspaceId });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
  document.body.replaceChildren();
});

const heardOf = (patch: Partial<VoiceHeard>): VoiceHeard => ({
  id: 'turn-one',
  captureId: null,
  said: 'merge the payments-api branch',
  pendingWords: '',
  source: 'voice',
  language: 'en',
  verdict: 'unheard',
  error: null,
  ...patch,
});

const mount = () =>
  render(
    <VoiceAnywhere>
      <VoiceCardHost />
    </VoiceAnywhere>,
  );

const card = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-voice-card="float"]');

const announced = (): ReadonlyArray<string> =>
  Array.from(document.querySelectorAll('[data-voice-announce]'))
    .map((region) => region.textContent ?? '')
    .filter((text) => text !== '');

const must = (element: Element | null): Element => {
  if (element === null) {
    throw new Error('element missing');
  }
  return element;
};

const pass = (ms: number): void => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

describe('the card host', () => {
  it('shows nothing when nothing is going on', () => {
    mount();

    expect(card()).toBeNull();
  });

  it('shows the card with no chat, no pill and one announcement while it listens', () => {
    mount();

    act(() => {
      store.setState({
        voiceMic: 'listening',
        voiceHeard: heardOf({ verdict: 'listening', said: 'merge the', pendingWords: 'branch' }),
      });
    });

    expect(card()?.textContent).toContain('merge the branch');
    expect(document.querySelector('[data-voice-pill]')).toBeNull();
    expect(store.getState().drawer).toBeNull();
    expect(announced()).toEqual(['Listening']);
  });

  it('keeps the chat closed when the phrase is done and says it once', () => {
    mount();

    act(() => {
      store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
    });

    expect(card()?.textContent).toContain('I did not catch that. Say it again.');
    expect(store.getState().drawer).toBeNull();
    expect(announced()).toEqual(['I did not catch that. Say it again.']);
  });

  it('draws no card while the chat is open', () => {
    mount();
    act(() => {
      store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
    });
    expect(card()).not.toBeNull();

    act(() => store.getState().openDrawer({ kind: 'assistant', sessionId: null, payload: null }));

    expect(card()).toBeNull();
  });

  it('goes after four seconds for nothing heard', () => {
    mount();
    act(() => {
      store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
    });

    pass(3_900);
    expect(card()).not.toBeNull();
    pass(200);

    expect(card()).toBeNull();
  });

  it('falls back to Listening when a finished card goes while listening is on', () => {
    mount();
    act(() => {
      store.getState().voiceListenBegin({ token: 'token-1', windowLabel: 'main' });
      store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
    });

    pass(4_100);

    expect(card()?.textContent).toContain('Listening');
  });

  it('grows from the pill to the words of an open microphone, and back when they are dropped', () => {
    mount();
    act(() => store.getState().voiceListenBegin({ token: 'token-1', windowLabel: 'main' }));
    expect(card()?.dataset.voiceCardSize).toBe('pill');

    act(() =>
      store.getState().voiceSpokenHear({
        spoken: {
          id: 'phrase-one',
          said: 'merge the',
          pendingWords: 'branch',
          language: 'en',
          workspaceId: null,
          isFinal: false,
          startedAtMs: 0,
          workingHeardId: null,
        },
      }),
    );
    expect(card()?.dataset.voiceCardSize).toBe('card');
    expect(card()?.textContent).toContain('merge the branch');

    act(() => store.getState().voiceSpokenDrop({ id: 'phrase-one' }));
    expect(card()?.dataset.voiceCardSize).toBe('pill');
  });

  it('waits while the pointer is over it', () => {
    mount();
    act(() => {
      store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
    });
    const host = document.querySelector<HTMLElement>('[data-voice-card-host]');
    if (host === null) {
      throw new Error('no host');
    }

    fireEvent.mouseEnter(host);
    pass(30_000);
    expect(card()).not.toBeNull();

    fireEvent.mouseLeave(host);
    pass(4_100);
    expect(card()).toBeNull();
  });

  it('stays while the voice reads it, then goes after the rest of its time', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    mount();
    act(() => {
      store.setState({
        voiceHeard: heardOf({ verdict: 'unheard' }),
        voiceReplySpeaking: { replyId: 'reply-one', key: 'answer:turn-one' },
      });
    });

    pass(30_000);
    expect(card()).not.toBeNull();

    act(() => store.getState().voiceReplyEnd());
    pass(900);
    expect(card()).not.toBeNull();
    pass(200);
    expect(card()).toBeNull();
  });

  it('leaves the time to read a note that comes when a call stops the voice', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    mount();
    const heard = heardOf({ verdict: 'planned', said: 'what is left on ledger-core' });
    const key = `answer:${heard.id}`;
    const turn = turnEntryOf({
      id: heard.id,
      said: heard.said,
      source: 'voice',
      languages: ['en'],
      outcome: 'Answered',
      status: 'done',
      steps: [],
      items: [{ kind: 'answer', markdown: 'Two checks still run.', refs: [], asOf: null }],
      workspaceId: A.workspaceId,
      createdAt: '2026-12-27T10:00:00.000Z',
    });
    act(() => {
      store.setState((state) => ({
        settings: { ...state.settings, [SETTING_VOICE_REPLY]: 'true' },
        voiceTurns: { [turn.id]: turn },
        voiceTurnIds: [turn.id],
        voiceHeard: heard,
        voiceReplySpeaking: { replyId: 'reply-one', key },
      }));
    });
    pass(30_000);

    act(() => {
      store.getState().voiceReplyTell({
        key,
        note: {
          kind: 'cut',
          isRecording: false,
          isQuestion: false,
          app: null,
          isOnSpeakers: false,
        },
      });
      store.getState().voiceReplyEnd();
    });
    expect(card()?.textContent).toContain('Stopped, you were in a call.');
    pass(5_900);
    expect(card()).not.toBeNull();
    pass(200);
    expect(card()).toBeNull();
  });

  it('closes with the icon and stops listening', () => {
    mount();
    act(() => {
      store.getState().voiceListenBegin({ token: 'token-1', windowLabel: 'main' });
      store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
    });

    fireEvent.click(must(document.querySelector('[aria-label="Close"]')));

    expect(store.getState().voiceListening).toBeNull();
    expect(card()).toBeNull();
  });

  it('closes with Escape', () => {
    mount();
    act(() => {
      store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
    });

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    expect(card()).toBeNull();
  });

  it('opens the chat on a click and goes', () => {
    mount();
    act(() => {
      store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
    });

    fireEvent.click(must(card()));

    expect(store.getState().drawer?.kind).toBe('assistant');
    expect(card()).toBeNull();
  });

  it('stays empty for a turn that belongs to another workspace', () => {
    mount();
    const turn = turnEntryOf({
      id: 'turn-one',
      said: 'show me the board',
      source: 'voice',
      outcome: 'Answered',
      status: 'done',
      steps: [],
      items: [{ kind: 'answer', markdown: 'Two need you.', refs: [], asOf: null }],
      workspaceId: 'workspace-elsewhere',
      createdAt: new Date().toISOString(),
    });

    act(() => {
      store.setState({
        voiceHeard: heardOf({ verdict: 'planned' }),
        voiceTurns: { 'turn-one': turn },
        voiceTurnIds: ['turn-one'],
      });
    });

    expect(card()).toBeNull();
  });

  it('opens the chat instead of a card when the page is under 420 wide', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 });
    mount();

    act(() => {
      store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
    });

    expect(card()).toBeNull();
    expect(store.getState().drawer?.kind).toBe('assistant');
  });

  it.each([{ isOpenBefore: false }, { isOpenBefore: true }])(
    'leaves the chat closed when the person closes it on a narrow page: $isOpenBefore',
    ({ isOpenBefore }) => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 });
      mount();
      if (isOpenBefore) {
        act(() =>
          store.getState().openDrawer({ kind: 'assistant', sessionId: null, payload: null }),
        );
      }
      act(() => {
        store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
      });
      expect(store.getState().drawer?.kind).toBe('assistant');

      act(() => store.getState().closeDrawer());
      expect(store.getState().drawer).toBeNull();

      act(() => {
        store.setState({ voiceHeard: { ...heardOf({ verdict: 'unheard' }), id: 'heard-next' } });
      });
      expect(store.getState().drawer?.kind).toBe('assistant');
    },
  );

  it('draws no card when a dock tool is at full width', () => {
    mount();
    act(() => {
      store.setState({ maximizedDock: 'assistant', voiceHeard: heardOf({ verdict: 'unheard' }) });
    });

    expect(card()).toBeNull();
  });
});

const settle = async (): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
};

const buttons = (): ReadonlyArray<string> =>
  Array.from(card()?.querySelectorAll('button') ?? [])
    .filter((button) => button.getAttribute('aria-label') !== 'Close')
    .map((button) => button.textContent ?? '');

describe('the lines that used to live only in the chat', () => {
  it('opens System Settings from the line of a blocked microphone', async () => {
    stubStoryInvoke({ open_privacy_settings: () => null });
    mount();
    act(() => store.getState().setVoiceMic({ mic: 'blocked' }));

    expect(card()?.textContent).toContain('macOS is blocking the microphone for Goodboy.');
    expect(buttons()).toEqual(['Open System Settings']);
    fireEvent.click(must(card()?.querySelector('button:not([aria-label="Close"])') ?? null));
    await settle();

    expect(storySpies.tauriInvoke.mock.calls).toContainEqual([
      'open_privacy_settings',
      { pane: 'microphone' },
    ]);
    pass(60_000);
    expect(card()).not.toBeNull();
    act(() => store.getState().setVoiceMic({ mic: 'ready' }));
    expect(card()).toBeNull();
  });

  it('comes back at the next try after it was closed', () => {
    mount();
    act(() => store.getState().setVoiceMic({ mic: 'blocked' }));
    fireEvent.click(must(document.querySelector('[aria-label="Close"]')));
    expect(card()).toBeNull();

    act(() => store.getState().setVoiceMic({ mic: 'blocked' }));

    expect(card()).not.toBeNull();
  });

  it('names a speech model that is not here yet, and one that failed with its retry', async () => {
    Reflect.set(window, '__TAURI_INTERNALS__', {});
    stubStoryInvoke({
      transcribe_model_status: () => modelStatusOf({ state: 'failed', failure: 'network' }),
    });
    mount();
    act(() => store.getState().setVoiceMic({ mic: 'downloading' }));
    expect(card()?.textContent).toContain('The speech model is downloading.');
    await settle();

    expect(card()?.textContent).toContain("Couldn't download the speech model.");
    expect(buttons()).toEqual(['Retry download']);
    Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
  });

  it('keeps the download on the card until it is ready or fails, retry included', async () => {
    Reflect.set(window, '__TAURI_INTERNALS__', {});
    let status = modelStatusOf({ state: 'failed', failure: 'network', revision: 1 });
    stubStoryInvoke({
      transcribe_model_status: () => status,
      transcribe_model_retry: () => status,
    });
    mount();
    act(() => store.getState().setVoiceMic({ mic: 'downloading' }));
    await settle();
    pass(60_000);
    expect(buttons()).toEqual(['Retry download']);

    status = modelStatusOf({ state: 'downloading', revision: 2 });
    fireEvent.click(must(card()?.querySelector('button:not([aria-label="Close"])') ?? null));
    await settle();
    expect(buttons()).toEqual([]);
    pass(60_000);
    expect(card()?.textContent).toContain('percent. Typing works now.');
    cleanup();

    status = modelStatusOf({ state: 'ready', revision: 3 });
    mount();
    await settle();
    expect(card()?.textContent).toContain('The speech model is ready.');
    pass(5_900);
    expect(card()).not.toBeNull();
    pass(200);
    expect(card()).toBeNull();
    Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
  });

  it.each([
    LISTEN_NOTES.quiet,
    LISTEN_NOTES.deviceLost,
    LISTEN_NOTES.meeting,
    LISTEN_NOTES.meetingStopped,
    LISTEN_NOTES.busy,
    LISTEN_NOTES.moved,
  ])('says "%s" on the card with no button, then goes', (text) => {
    mount();
    act(() => store.getState().voiceListenEnd({ note: { text, isFault: false } }));

    expect(card()?.textContent).toContain(text);
    expect(buttons()).toEqual([]);
    expect(announced()).toEqual([text]);
    pass(6_100);
    expect(card()).toBeNull();
  });

  it('says the same line again when it happens again', () => {
    mount();
    const note = { text: LISTEN_NOTES.quiet, isFault: false };
    act(() => store.getState().voiceListenEnd({ note }));
    pass(6_100);

    act(() => store.getState().voiceListenEnd({ note }));

    expect(card()?.textContent).toContain(LISTEN_NOTES.quiet);
  });

  it('counts the note about the provider as told only once it was drawn', () => {
    localStorage.removeItem(STORAGE_KEYS.voiceListenTold);
    expect(firstListenNote()?.text).toBe(LISTEN_NOTES.sends);
    const note = firstListenNote();
    expect(note?.text).toBe(LISTEN_NOTES.sends);

    mount();
    act(() => store.getState().voiceListenTell({ note }));

    expect(card()?.textContent).toContain(LISTEN_NOTES.sends);
    expect(firstListenNote()).toBeNull();
  });

  it('does not repeat on the card what the open chat already said', () => {
    mount();
    act(() => store.getState().openDrawer({ kind: 'assistant', sessionId: null, payload: null }));
    act(() =>
      store.getState().voiceListenEnd({ note: { text: LISTEN_NOTES.quiet, isFault: false } }),
    );

    act(() => store.getState().closeDrawer());

    expect(card()).toBeNull();
  });
});

describe('the card place', () => {
  it('takes no focus and has no overlay role, so it hides no browser tab', () => {
    const outside = document.createElement('input');
    document.body.append(outside);
    outside.focus();
    mount();

    act(() => {
      store.setState({
        voiceHeard: heardOf({ verdict: 'planned' }),
        voicePlan: {
          id: 'turn-one',
          utterance: 'merge the payments-api branch',
          language: 'en',
          source: 'voice',
          status: 'needs',
          screen: { sessionId: null },
          steps: [
            {
              index: 0,
              commandId: 'git.merge',
              raw: {},
              status: 'needs',
              describe: null,
              resolved: null,
              picked: {},
              pending: { kind: 'confirm', text: 'Merge payments-api into main?', verb: 'Merge' },
              isConfirmed: false,
              outcome: null,
              reason: null,
              undoId: null,
              inverse: null,
              seen: null,
            },
          ],
        },
      });
    });

    const host = document.querySelector<HTMLElement>('[data-voice-card-host]');
    expect(card()?.textContent).toContain('Merge payments-api into main?');
    expect(document.activeElement).toBe(outside);
    expect(host?.matches(OVERLAY_SELECTOR)).toBe(false);
    expect(host?.querySelector(OVERLAY_SELECTOR)).toBeNull();
  });

  it('sits left of the dock so it never covers a terminal line or a browser tab', () => {
    const stage = document.createElement('div');
    stage.setAttribute('data-studio-host', '');
    const dock = document.createElement('div');
    dock.setAttribute('data-dock-pane', 'browser');
    document.body.append(stage, dock);
    stage.getBoundingClientRect = () => new DOMRect(0, 0, 1024, 768);
    dock.getBoundingClientRect = () => new DOMRect(600, 0, 424, 768);
    mount();

    act(() => {
      store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
    });

    const host = document.querySelector<HTMLElement>('[data-voice-card-host]');
    const right = Number.parseFloat(host?.style.right ?? '0');
    expect(window.innerWidth - right).toBeLessThanOrEqual(600);
  });

  it('sits in the page column above the bottom bar on every page', () => {
    const host = document.createElement('div');
    host.setAttribute('data-studio-host', '');
    host.getBoundingClientRect = () => new DOMRect(240, 40, 776, 692);
    document.body.append(host);
    mount();

    act(() => {
      store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
    });

    const place = document.querySelector<HTMLElement>('[data-voice-card-host]')?.style;
    expect(window.innerWidth - Number.parseFloat(place?.right ?? '')).toBe(1000);
    expect(window.innerHeight - Number.parseFloat(place?.bottom ?? '')).toBe(716);
  });

  it('moves left when a dock opens inside a page that keeps its width', () => {
    const host = document.createElement('div');
    host.setAttribute('data-studio-host', '');
    host.getBoundingClientRect = () => new DOMRect(0, 0, 1024, 768);
    document.body.append(host);
    mount();
    act(() => {
      store.setState({ voiceHeard: heardOf({ verdict: 'unheard' }) });
    });

    const dock = document.createElement('div');
    dock.setAttribute('data-dock-pane', 'monitoring');
    dock.getBoundingClientRect = () => new DOMRect(600, 0, 424, 768);
    document.body.append(dock);
    act(() => store.getState().openDrawer({ kind: 'monitoring', sessionId: null, payload: null }));

    const place = document.querySelector<HTMLElement>('[data-voice-card-host]')?.style;
    expect(window.innerWidth - Number.parseFloat(place?.right ?? '')).toBe(584);
  });
});
