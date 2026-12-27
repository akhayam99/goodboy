// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdClock } from '../../../../test/holdClock';
import { TAP_MAX_MS } from '../../tapOrHoldOf';
import { warmVoiceCard } from '../../testing/warmVoiceCard';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  importStore,
  openStorySqlite,
  storySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  voiceTestKit,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { CommandCenter } from '../../../../app/components/AppTopBar/CommandCenter';
import { STORAGE_KEYS } from '../../../../shared/lib/storage-keys';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { NAMES } from '../../../../shared/utils/names';
import { hearTranscript } from '../../hearTranscript';
import { startListening } from '../../listening/startListening';
import { VoiceCardHost } from '../VoiceCard/VoiceCardHost';
import { VoiceControlBridge } from '../VoiceControlBridge';
import { loadVoiceEngine } from '../../loadVoiceEngine';
import { voicePortsOf } from '../../voicePortsOf';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
  await loadVoiceEngine();
  await warmVoiceCard();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  holdClock.start();
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({
    voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
    voice_engine_warm: () => undefined,
    voice_capture_keep: () => null,
    voice_capture_stop: () => null,
    voice_capture_cancel: () => null,
    voice_listen_start: () => ({ listenId: 'voice-listen-1' }),
    voice_listen_stop: () => null,
    voice_listen_pause: () => null,
    voice_listen_resume: () => null,
    voice_reply_stop: () => null,
  });
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  localStorage.setItem(STORAGE_KEYS.voiceListenTold, '1');
  store.setState({ sessions: [A, B], currentSessionId: A.id });
  await storySqlite().execute(
    'INSERT OR IGNORE INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [A.workspaceId, 'Harborline', 'harborline', 1, 1],
  );
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
});

type CallParams = {
  readonly command: string;
};

type HearParams = {
  readonly isReal?: boolean;
  readonly committed: string;
  readonly isFinal: boolean;
};

const callsTo = ({ command }: CallParams) =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command);

const press = (): void => {
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Space', ctrlKey: true, cancelable: true }),
    );
    holdClock.pass({ ms: TAP_MAX_MS });
  });
};

const release = (): void => {
  act(() => {
    holdClock.pass({ ms: 1000 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', ctrlKey: true }));
  });
};

const tap = (): void => {
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Space', ctrlKey: true, cancelable: true }),
    );
    holdClock.pass({ ms: 120 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', ctrlKey: true }));
  });
};

const listening = () => store.getState().voiceListening;

const hear = async ({ committed, isFinal, isReal = false }: HearParams): Promise<void> => {
  const kit = voiceTestKit({ store });
  const ports = isReal ? voicePortsOf({ env: kit.ports.env }) : kit.ports;
  await act(async () => {
    if (isFinal) {
      store.getState().setVoiceMic({ mic: 'working' });
    }
    await hearTranscript({
      transcript: {
        captureId: 'voice-capture-1',
        committed,
        pendingWords: '',
        language: 'en',
        isFinal,
      },
      getState: store.getState,
      loadPorts: () => Promise.resolve(ports),
    });
  });
};

const renderBar = () =>
  render(
    <>
      <VoiceControlBridge />
      <VoiceCardHost />
      <textarea aria-label="Composer" />
      <CommandCenter />
    </>,
  );

const NARROW_WIDTH = 400;

const goNarrow = (): void => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: NARROW_WIDTH });
};

const card = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-voice-card="float"]');

const announced = () => document.querySelector('[data-voice-announce]')?.textContent ?? '';

const searchName = () => `${NAMES.searchOrRun} (${shortcutGlyphs('palette.open')})`;

describe('voice from any page', () => {
  it('leaves the speech engine alone at launch and warms it when the key goes down', async () => {
    renderBar();
    await act(async () => {});
    expect(callsTo({ command: 'voice_engine_warm' })).toHaveLength(0);

    press();

    await waitFor(() => expect(callsTo({ command: 'voice_engine_warm' })).toHaveLength(1));
  });

  it('turns Search or run into the listening pill while held when the page is narrow, stays on the page, and reads Working on release', async () => {
    goNarrow();
    renderBar();
    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));

    const pill = screen.getByLabelText(`Listening, release ${shortcutGlyphs('voice.talk')} to run`);
    expect(pill.getAttribute('role')).toBeNull();
    expect(announced()).toBe('Listening');
    expect(screen.queryByRole('button', { name: searchName() })).toBeNull();
    act(() =>
      store.getState().voiceHearPartial({
        captureId: 'voice-capture-1',
        committed: 'allow Lead to run',
        pendingWords: 'the tests',
        language: 'en',
      }),
    );
    await waitFor(() => expect(pill.textContent).toContain('allow Lead to run the tests'));
    expect(pill.querySelector('[data-heard-unsure]')?.textContent).toBe(' the tests');
    expect(store.getState().drawer).toBeNull();

    release();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_stop' })).toHaveLength(1));
    act(() => store.getState().setVoiceMic({ mic: 'working' }));
    screen.getByLabelText('Working');
    expect(announced()).toBe('Working');
    expect(store.getState().appStudio).toBeNull();
    expect(store.getState().currentSessionId).toBe(A.id);
  });

  it('shows a card while held, with no pill, and keeps the chat closed through the final phrase', async () => {
    renderBar();
    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));
    expect(card()?.textContent).toContain('Listening');
    expect(document.querySelector('[data-voice-pill]')).toBeNull();

    await hear({ committed: 'show me the board', isFinal: false });
    expect(store.getState().drawer).toBeNull();

    release();
    await hear({ committed: 'show me the board', isFinal: true });

    expect(store.getState().drawer).toBeNull();
    expect(store.getState().maximizedDock).toBeNull();
    expect(card()).not.toBeNull();
  });

  it('says on the card what a phrase changed when no model was needed, with Undo', async () => {
    renderBar();
    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));
    release();

    await hear({ committed: 'switch to light theme', isFinal: true, isReal: true });

    await waitFor(() => expect(card()?.textContent).toContain('Switched to the light theme'));
    within(card() ?? document.body).getByText('Undo');
  });

  it('says on a card that a phrase was not heard, without opening the chat', async () => {
    renderBar();
    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));
    release();

    await hear({ committed: '', isFinal: true });

    expect(store.getState().drawer).toBeNull();
    expect(card()?.textContent).toContain('I did not catch that. Say it again.');
    expect(announced()).toBe('I did not catch that. Say it again.');
  });

  it('leaves the field you type in alone while the card shows', async () => {
    renderBar();
    const field = screen.getByRole('textbox', { name: 'Composer' });
    field.focus();
    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));
    release();

    await hear({ committed: 'show me the board', isFinal: true });

    expect(store.getState().drawer).toBeNull();
    expect(document.activeElement).toBe(field);
  });

  it('opens the chat for the phrase when the page is too narrow for a card', async () => {
    goNarrow();
    renderBar();
    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));
    release();

    await hear({ committed: 'show me the board', isFinal: true });

    expect(card()).toBeNull();
    expect(store.getState().drawer?.kind).toBe('assistant');
  });
});

describe('a window that boots', () => {
  it('releases the microphone it still holds, before anything can start', async () => {
    renderBar();

    await waitFor(() =>
      expect(callsTo({ command: 'voice_window_release' }).map((call) => call[1])).toEqual([
        { windowLabel: 'main' },
      ]),
    );
    expect(callsTo({ command: 'voice_listen_start' })).toHaveLength(0);
  });

  it('a start made right after boot waits for the release and is not cancelled by it', async () => {
    let openRelease: () => void = () => undefined;
    const released = new Promise<null>((resolve) => {
      openRelease = () => resolve(null);
    });
    stubStoryInvoke({
      voice_window_release: () => released,
      voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
      voice_capture_cancel: () => null,
      voice_listen_start: () => ({ listenId: 'voice-listen-1' }),
      voice_engine_warm: () => undefined,
    });
    renderBar();
    const starting = startListening({ getState: store.getState });
    await act(async () => {
      await Promise.resolve();
    });
    expect(callsTo({ command: 'voice_listen_start' })).toHaveLength(0);

    const order = (): ReadonlyArray<unknown> =>
      storySpies.tauriInvoke.mock.calls
        .map((call) => call[0])
        .filter((name) => name === 'voice_window_release' || name === 'voice_listen_start');
    openRelease();
    await act(async () => {
      await starting;
    });

    expect(listening()?.listenId).toBe('voice-listen-1');
    expect(order()).toEqual(['voice_window_release', 'voice_listen_start']);
  });

  it('leaves a listening that is live alone when the bridge mounts again', async () => {
    act(() => {
      store.getState().voiceListenBegin({ token: 'token-1', windowLabel: 'main' });
      store.getState().voiceListenOpen({ token: 'token-1', listenId: 'voice-listen-1' });
      store.getState().openDrawer({ kind: 'assistant', sessionId: null, payload: null });
    });
    renderBar();
    await act(async () => {
      await Promise.resolve();
    });

    expect(callsTo({ command: 'voice_window_release' })).toHaveLength(0);
    expect(listening()?.listenId).toBe('voice-listen-1');
  });
});

describe('a voice that reads an answer', () => {
  const read = (): void => {
    act(() => {
      store.getState().voiceReplyBegin({ replyId: 'reply-one', key: 'answer:turn-one' });
    });
  };

  it('stops the moment the talk key goes down', async () => {
    renderBar();
    read();

    press();

    expect(callsTo({ command: 'voice_reply_stop' })).toHaveLength(1);
    await waitFor(() => expect(store.getState().voiceReplySpeaking).toBeNull());
  });

  it('stops when the chat closes', async () => {
    act(() => store.getState().openDrawer({ kind: 'assistant', sessionId: null, payload: null }));
    renderBar();
    read();

    act(() => store.getState().closeDrawer());

    expect(callsTo({ command: 'voice_reply_stop' })).toHaveLength(1);
    await waitFor(() => expect(store.getState().voiceReplySpeaking).toBeNull());
  });
});

describe('one tap and it listens', () => {
  it('a tap turns listening on, shows a card without the chat, and sends no hold phrase', async () => {
    renderBar();
    tap();

    await waitFor(() => expect(listening()?.listenId).toBe('voice-listen-1'));
    expect(store.getState().drawer).toBeNull();
    expect(card()?.textContent).toContain('Listening');
    expect(callsTo({ command: 'voice_capture_stop' })).toHaveLength(0);
    expect(callsTo({ command: 'voice_capture_cancel' })).toHaveLength(1);
    expect(store.getState().voiceHeard).toBeNull();
    expect(store.getState().voiceMic).toBe('ready');
  });

  it('a second tap turns it off', async () => {
    renderBar();
    tap();
    await waitFor(() => expect(listening()?.listenId).toBe('voice-listen-1'));

    tap();

    await waitFor(() => expect(listening()).toBeNull());
    expect(callsTo({ command: 'voice_listen_stop' })).toHaveLength(1);
    expect(callsTo({ command: 'voice_listen_start' })).toHaveLength(1);
  });

  it('a tap while it listens turns it off at once, before the capture is cancelled', async () => {
    renderBar();
    tap();
    await waitFor(() => expect(listening()?.listenId).toBe('voice-listen-1'));
    let openCancel: () => void = () => undefined;
    const cancelled = new Promise<null>((resolve) => {
      openCancel = () => resolve(null);
    });
    stubStoryInvoke({
      voice_capture_start: () => ({ captureId: 'voice-capture-2' }),
      voice_engine_warm: () => undefined,
      voice_capture_cancel: () => cancelled,
      voice_listen_stop: () => null,
      voice_listen_start: () => ({ listenId: 'voice-listen-2' }),
    });
    act(() =>
      store.getState().voiceSpokenHear({
        spoken: {
          id: 'voice-phrase-1-1',
          said: 'merge the',
          pendingWords: 'one',
          language: 'en',
          workspaceId: A.workspaceId,
          isFinal: false,
          startedAtMs: 0,
          workingHeardId: null,
        },
      }),
    );

    tap();

    expect(listening()).toBeNull();
    expect(store.getState().voiceSpoken).toEqual([]);
    expect(callsTo({ command: 'voice_listen_stop' })).toHaveLength(1);
    openCancel();
    await waitFor(() =>
      expect(callsTo({ command: 'voice_capture_cancel' }).map(([, args]) => args)).toEqual([
        { captureId: 'voice-capture-1' },
        { captureId: 'voice-capture-2' },
      ]),
    );
    expect(listening()).toBeNull();
    expect(callsTo({ command: 'voice_listen_start' })).toHaveLength(1);
  });

  it('a tap keeps the phrase Fido is working on in view', async () => {
    renderBar();
    const working = {
      id: 'heard-1',
      captureId: null,
      said: 'show me the board',
      pendingWords: '',
      source: 'voice',
      language: 'en',
      verdict: 'working',
      error: null,
    } as const;
    act(() => store.getState().voiceShowHeard({ heard: working }));

    tap();

    await waitFor(() => expect(listening()?.listenId).toBe('voice-listen-1'));
    expect(store.getState().voiceHeard).toEqual(working);
  });

  it('holding the key while it listens stays push to talk and leaves listening on', async () => {
    renderBar();
    tap();
    await waitFor(() => expect(listening()?.listenId).toBe('voice-listen-1'));

    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(2));
    release();

    await waitFor(() => expect(callsTo({ command: 'voice_capture_stop' })).toHaveLength(1));
    expect(listening()?.listenId).toBe('voice-listen-1');
  });

  it('closing the chat turns listening off', async () => {
    renderBar();
    tap();
    await waitFor(() => expect(listening()?.listenId).toBe('voice-listen-1'));
    act(() => store.getState().openDrawer({ kind: 'assistant', sessionId: null, payload: null }));

    act(() => store.getState().closeDrawer());

    await waitFor(() => expect(listening()).toBeNull());
    expect(callsTo({ command: 'voice_listen_stop' })).toHaveLength(1);
    expect(store.getState().voiceListenNote).toBeNull();
  });

  it('pauses when another app comes in front and resumes when Goodboy is back', async () => {
    renderBar();
    tap();
    await waitFor(() => expect(listening()?.listenId).toBe('voice-listen-1'));

    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    await waitFor(() => expect(callsTo({ command: 'voice_listen_pause' })).toHaveLength(1));

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() => expect(callsTo({ command: 'voice_listen_resume' })).toHaveLength(1));
    expect(store.getState().voiceListenNote).toBeNull();
  });
});
