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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { NAMES } from '../../../../shared/utils/names';
import { modelStatusOf } from '../../../../shared/speechModel/testing/modelStatusOf';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { VoicePage } from './index';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

let store: StoryStore;
let themeOf: () => string;
let resetTheme: () => void;

beforeAll(async () => {
  store = await importStore();
  const theme = await import('../../../../shared/lib/theme');
  themeOf = () => theme.useThemeStore.getState().preference;
  resetTheme = () => theme.switchTheme({ to: 'dark' });
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  resetTheme();
  stubStoryInvoke({ open_privacy_settings: () => null, voice_engine_warm: () => undefined });
  store.setState({
    sessions: [A, B],
    currentSessionId: A.id,
    currentWorkspaceId: A.workspaceId,
  });
  await storySqlite().execute(
    'INSERT OR IGNORE INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [A.workspaceId, 'Harborline', 'harborline', 1, 1],
  );
});

afterEach(() => {
  cleanup();
});

const field = (): HTMLTextAreaElement => {
  const found = screen.getByRole('textbox', { name: `Talk to ${ASSISTANT_NAME}` });
  if (!(found instanceof HTMLTextAreaElement)) {
    throw new Error('the composer is not a text area');
  }
  return found;
};

const typeAndSend = ({ text }: { readonly text: string }): void => {
  fireEvent.change(field(), { target: { value: text } });
  fireEvent.keyDown(field(), { key: 'Enter' });
};

const micWord = () => document.querySelector('[data-voice-mic]')?.textContent;

const callsTo = ({ command }: { readonly command: string }) =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command);

describe('the Voice page is the full view of the Goodboy thread', () => {
  it('shows what Goodboy can do by area when nothing was said, and a click fills the composer', () => {
    render(<VoicePage />);

    const empty = screen.getByTestId('assistant-empty');
    const counts = [...empty.querySelectorAll('p.justify-between span:last-child')].map((node) =>
      Number(node.textContent),
    );
    expect(counts.length).toBeGreaterThan(0);
    expect(counts.every((count) => count > 0)).toBe(true);
    expect(screen.queryByRole('region', { name: NAMES.earlierVoiceCommands })).toBeNull();

    const phrase = within(empty).getAllByRole('button')[0];
    if (phrase === undefined) {
      throw new Error('no example phrase');
    }
    fireEvent.click(phrase);

    expect(field().value).toBe((phrase.textContent ?? '').replace(/[“”]/g, ''));
    expect(store.getState().voicePlan).toBeNull();
    expect(store.getState().voiceTurnIds).toEqual([]);
  });

  it('shows a typed phrase in the one thread and lists it under Earlier', async () => {
    render(<VoicePage />);

    typeAndSend({ text: 'switch to light theme' });

    await waitFor(() => expect(themeOf()).toBe('light'));
    const thread = await screen.findByTestId('ask-thread');
    await waitFor(() => within(thread).getByText('switch to light theme'));
    expect(screen.queryByTestId('assistant-empty')).toBeNull();
    const earlier = screen.getByRole('region', { name: NAMES.earlierVoiceCommands });
    within(earlier).getByText('“switch to light theme”');
  });

  it('undoes a phrase from its Earlier row', async () => {
    render(<VoicePage />);
    typeAndSend({ text: 'switch to light theme' });
    await waitFor(() => expect(themeOf()).toBe('light'));
    const earlier = await screen.findByRole('region', { name: NAMES.earlierVoiceCommands });

    fireEvent.click(await within(earlier).findByRole('button', { name: NAMES.undoVoiceCommand }));

    await waitFor(() => expect(themeOf()).toBe('dark'));
    await within(earlier).findByText('Undone');
  });

  it('marks the page as experimental next to its title', () => {
    render(<VoicePage />);

    screen.getByText('Experimental');
  });

  it('names every mic state in words', () => {
    render(<VoicePage />);

    const words = (['ready', 'listening', 'working', 'blocked', 'downloading'] as const).map(
      (mic) => {
        act(() => store.getState().setVoiceMic({ mic }));
        return micWord();
      },
    );

    expect(document.querySelector('[data-voice-mic]')?.getAttribute('role')).toBe('status');
    expect(words).toEqual([
      'Ready',
      'Listening',
      'Working',
      'Microphone blocked',
      'Speech model downloading',
    ]);
  });

  it('opens the microphone pane of System Settings when the mic is blocked, and typing still works', async () => {
    store.setState({ voiceMic: 'blocked' });
    render(<VoicePage />);

    fireEvent.click(screen.getByRole('button', { name: NAMES.openSystemSettings }));
    await waitFor(() =>
      expect(callsTo({ command: 'open_privacy_settings' }).map((call) => call[1])).toEqual([
        { pane: 'microphone' },
      ]),
    );

    typeAndSend({ text: 'switch to light theme' });
    await waitFor(() => expect(themeOf()).toBe('light'));
  });

  it('tells you the speech model is downloading and lets you type', () => {
    store.setState({ voiceMic: 'downloading' });
    render(<VoicePage />);

    screen.getByText('The speech model is downloading. Typing works now.');
  });

  it('shows the real percent of the speech model download', async () => {
    Object.defineProperty(window, '__TAURI_INTERNALS__', { configurable: true, value: {} });
    stubStoryInvoke({
      open_privacy_settings: () => null,
      transcribe_model_status: () =>
        modelStatusOf({
          revision: 3,
          state: 'downloading',
          sizeBytes: 1000,
          doneBytes: 640,
        }),
    });
    store.setState({ voiceMic: 'downloading' });
    try {
      render(<VoicePage />);

      await screen.findByText('The speech model is downloading, 64 percent. Typing works now.');
    } finally {
      Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
    }
  });

  it('says so under the thread when a phrase was not understood', () => {
    render(<VoicePage />);

    act(() =>
      store.setState({
        voiceHeard: {
          id: 'heard-1',
          captureId: null,
          said: 'fai la cosa di Northwind',
          pendingWords: 0,
          source: 'typed',
          language: 'it',
          verdict: 'notUnderstood',
          error: null,
        },
      }),
    );

    screen.getByText(/“fai la cosa di Northwind”:/);
  });

  it('has no speech language menu in its head', () => {
    render(<VoicePage />);

    expect(screen.queryByRole('combobox', { name: NAMES.speechLanguage })).toBeNull();
  });
});
