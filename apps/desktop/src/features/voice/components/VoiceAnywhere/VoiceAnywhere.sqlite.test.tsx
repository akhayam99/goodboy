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
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  voiceTestKit,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { CommandCenter } from '../../../../app/components/AppTopBar/CommandCenter';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { NAMES } from '../../../../shared/utils/names';
import { hearTranscript } from '../../hearTranscript';
import { VoiceControlBridge } from '../VoiceControlBridge';
import { loadVoiceEngine } from '../../loadVoiceEngine';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
  await loadVoiceEngine();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({
    voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
    voice_engine_warm: () => undefined,
    voice_capture_stop: () => null,
    voice_capture_cancel: () => null,
  });
  store.setState({ sessions: [A, B], currentSessionId: A.id });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

type CallParams = {
  readonly command: string;
};

type HearParams = {
  readonly committed: string;
  readonly isFinal: boolean;
};

const callsTo = ({ command }: CallParams) =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command);

const press = (): void => {
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Space', altKey: true, cancelable: true }),
    );
  });
};

const release = (): void => {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', altKey: true }));
  });
};

const hear = async ({ committed, isFinal }: HearParams): Promise<void> => {
  const { ports } = voiceTestKit({ store });
  await act(async () => {
    await hearTranscript({
      transcript: {
        captureId: 'voice-capture-1',
        committed,
        pendingWords: 0,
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
      <textarea aria-label="Composer" />
      <CommandCenter />
    </>,
  );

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

  it('turns Search or run into the listening pill while held, stays on the page, and reads Working on release', async () => {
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
        pendingWords: 2,
        language: 'en',
      }),
    );
    await waitFor(() => expect(pill.textContent).toContain('allow Lead to run'));
    expect(pill.textContent).not.toContain('the tests');
    expect(store.getState().drawer).toBeNull();

    release();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_stop' })).toHaveLength(1));
    act(() => store.getState().setVoiceMic({ mic: 'working' }));
    screen.getByLabelText('Working');
    expect(announced()).toBe('Working');
    expect(store.getState().appStudio).toBeNull();
    expect(store.getState().currentSessionId).toBe(A.id);
  });

  it('keeps the chat closed while words arrive and opens it on the final phrase', async () => {
    renderBar();
    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));

    await hear({ committed: 'show me the board', isFinal: false });
    expect(store.getState().drawer).toBeNull();

    release();
    await hear({ committed: 'show me the board', isFinal: true });

    expect(store.getState().drawer?.kind).toBe('assistant');
    expect(store.getState().maximizedDock).toBeNull();
  });

  it('opens the chat for a phrase that is not heard, so the failure shows in it', async () => {
    renderBar();
    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));
    release();

    await hear({ committed: '', isFinal: true });

    expect(store.getState().drawer?.kind).toBe('assistant');
  });

  it('leaves the field you type in alone when the chat opens', async () => {
    renderBar();
    const field = screen.getByRole('textbox', { name: 'Composer' });
    field.focus();
    press();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));
    release();

    await hear({ committed: 'show me the board', isFinal: true });

    expect(store.getState().drawer?.kind).toBe('assistant');
    expect(document.activeElement).toBe(field);
  });
});
