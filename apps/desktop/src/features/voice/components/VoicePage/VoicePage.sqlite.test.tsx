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
import { listVoiceTurns } from '@goodboy/db/voice-turns';
import { aSession } from '@goodboy/types/testing';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  voiceTestKit,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { resolveArgsDouble } from '../../../../test/storyHarness/resolveArgsDouble';
import { NAMES } from '../../../../shared/utils/names';
import { shortcutKeysOf } from '../../../../shared/keyboard/shortcutKeysOf';
import { modelStatusOf } from '../../../../shared/speechModel/testing/modelStatusOf';
import { COMMAND_MAP } from '../../../commands/map/commandMap';
import type { Candidate } from '../../../commands/plan';
import { commandCountOf } from '../../commandCountOf';
import { VoiceControlBridge } from '../VoiceControlBridge';
import { VoicePage } from './index';
import { voiceTurnListOf } from '../../../../test/voiceTurnListOf';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

let store: StoryStore;
let themeOf: () => string;
let resetTheme: () => void;
let switchToLight: () => void;

beforeAll(async () => {
  store = await importStore();
  const theme = await import('../../../../shared/lib/theme');
  themeOf = () => theme.useThemeStore.getState().preference;
  resetTheme = () => theme.switchTheme({ to: 'dark' });
  switchToLight = () => theme.switchTheme({ to: 'light' });
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  resetTheme();
  stubStoryInvoke({ open_privacy_settings: () => null, voice_engine_warm: () => undefined });
  store.setState({ sessions: [A, B], currentSessionId: A.id });
  await storySqlite().execute(
    'INSERT OR IGNORE INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [A.workspaceId, 'Harborline', 'harborline', 1, 1],
  );
});

afterEach(() => {
  cleanup();
});

type TypeParams = {
  readonly text: string;
};

type AskParams = {
  readonly candidates: ReadonlyArray<Candidate>;
};

type RowParams = {
  readonly said: string;
};

type CallParams = {
  readonly command: string;
};

const box = () => screen.getByRole('textbox', { name: NAMES.voiceCommandBox });

const type = ({ text }: TypeParams): void => {
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.keyDown(box(), { key: 'Enter' });
};

const callsTo = ({ command }: CallParams) =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command);

const micWord = () => document.querySelector('[data-voice-mic]')?.textContent;

const historyRow = ({ said }: RowParams): HTMLElement => {
  const earlier = screen.getByRole('region', { name: NAMES.earlierVoiceCommands });
  const row = within(earlier).getByText(`“${said}”`).closest('li');
  if (row === null) {
    throw new Error(`no history row for ${said}`);
  }
  return row;
};

const page = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('[data-voice-page]');
  if (found === null) {
    throw new Error('the voice page is not rendered');
  }
  return found;
};

const askWhich = async ({ candidates }: AskParams) => {
  const kit = voiceTestKit({ store });
  const ports = {
    ...kit.ports,
    resolveArgs: resolveArgsDouble({
      names: {},
      ambiguous: { webhook: { question: 'Which session?', candidates } },
    }),
  };
  await store.getState().startPlan({
    utterance: 'mark the webhook one',
    ports,
    steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'webhook' } } }],
  });
  return kit;
};

const TWO: ReadonlyArray<Candidate> = [
  { label: 'Retry the webhook', detail: 'payments-api · 2h ago', value: B.id },
  { label: 'Fix the rounding drift', detail: 'ledger-core · 1d ago', value: A.id },
];

const startHold = () => {
  const kit = voiceTestKit({ store });
  void store.getState().startPlan({
    utterance: 'hold then mark',
    ports: kit.ports,
    steps: [
      { commandId: 'test.hold', args: { sessionId: B.id } },
      { commandId: 'test.mark', args: { sessionId: B.id } },
    ],
  });
  return kit;
};

const renderWithBridge = () =>
  render(
    <>
      <VoiceControlBridge />
      <VoicePage />
    </>,
  );

describe('the Voice control page', () => {
  it('shows examples by area, the searchable list of every command, and fills the box from an example', () => {
    render(<VoicePage />);

    screen.getByRole('heading', { name: NAMES.voiceControl });
    const every = screen.getByRole('button', {
      name: `${NAMES.seeEveryCommand} (${commandCountOf({ commands: COMMAND_MAP })})`,
    });
    fireEvent.click(every);
    expect(every.getAttribute('aria-expanded')).toBe('true');
    const commands = document.querySelector('[data-voice-commands]');
    expect(commands?.textContent).toContain('Look');
    expect(commands?.textContent).not.toMatch(/\b(look|navigation|sessions|lead)\b/);
    expect(document.querySelectorAll('[data-voice-commands] li')).toHaveLength(
      commandCountOf({ commands: COMMAND_MAP }),
    );
    fireEvent.change(screen.getByRole('searchbox', { name: NAMES.searchVoiceCommands }), {
      target: { value: 'theme' },
    });
    expect(document.querySelectorAll('[data-voice-commands] li')).toHaveLength(1);

    const examples = [...document.querySelectorAll('dd button')].map((row) => row.textContent);
    expect(examples[0]).toContain('cosa mi aspetta');
    expect(examples.join(' ')).not.toContain('archive the finished');
    fireEvent.click(screen.getByRole('button', { name: /switch to the light theme/ }));
    expect(screen.getByDisplayValue('switch to the light theme')).toBe(box());
    expect(document.activeElement).toBe(box());
  });

  it('runs a typed phrase, keeps it in the box, and undoes it from its row on top of Earlier', async () => {
    render(<VoicePage />);
    type({ text: 'switch to light theme' });

    await screen.findByText('1 step done');
    expect(themeOf()).toBe('light');
    expect(document.querySelector('[data-voice-transcript]')?.textContent).toBe(
      'switch to light themeTyped',
    );
    const rows = await listVoiceTurns({ db: storySqlite(), workspaceId: null });
    expect(rows.map((row) => [row.said, row.source, row.status])).toEqual([
      ['switch to light theme', 'typed', 'done'],
    ]);
    expect(screen.getAllByRole('button', { name: NAMES.undoVoiceCommand })).toHaveLength(1);

    fireEvent.click(
      within(historyRow({ said: 'switch to light theme' })).getByRole('button', {
        name: NAMES.undoVoiceCommand,
      }),
    );

    await waitFor(() => expect(themeOf()).toBe('dark'));
    await waitFor(() =>
      expect(voiceTurnListOf({ state: store.getState() })[0]?.status).toBe('undone'),
    );
    expect(document.querySelector('[data-voice-note]')?.textContent).toBe('Undone');
    const row = historyRow({ said: 'switch to light theme' });
    within(row).getByText('Theme restored');
    expect(screen.queryByRole('button', { name: NAMES.undoVoiceCommand })).toBeNull();
  });

  it('shares one undo with the global undo: the row reads Undone and the inverse ran once', async () => {
    render(<VoicePage />);
    type({ text: 'switch to light theme' });
    await waitFor(() => expect(themeOf()).toBe('light'));
    const entryId = voiceTurnListOf({ state: store.getState() })[0]?.id ?? '';
    expect(
      voiceTurnListOf({ state: store.getState() })[0]?.steps[0]?.undoId ?? null,
    ).not.toBeNull();

    await act(async () => {
      await store.getState().undoLastOperation();
    });

    await waitFor(() =>
      expect(voiceTurnListOf({ state: store.getState() })[0]?.status).toBe('undone'),
    );
    expect(themeOf()).toBe('dark');
    within(historyRow({ said: 'switch to light theme' })).getByText('Undone');
    expect(screen.queryByRole('button', { name: NAMES.undoVoiceCommand })).toBeNull();
    const rows = await listVoiceTurns({ db: storySqlite(), workspaceId: null });
    expect(rows[0]?.status).toBe('undone');

    switchToLight();
    const isUndone = await store
      .getState()
      .undoHistoryEntry({ entryId, ports: voiceTestKit({ store }).ports });
    expect(isUndone).toBe(false);
    expect(themeOf()).toBe('light');
  });

  it('offers the nearest commands with their phrase on a miss, and runs the one you pick', async () => {
    render(<VoicePage />);
    type({ text: 'make the theme light now please' });

    const near = await screen.findByRole('listbox', { name: 'Nearest commands' });
    const rows = within(near).getAllByRole('option');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => /“.+”/.test(row.textContent ?? ''))).toBe(true);
    screen.getByRole('button', { name: 'Ask in chat' });

    const theme = rows.find((row) => /theme/i.test(row.textContent ?? ''));
    if (theme === undefined) {
      throw new Error('no theme command near the words');
    }
    fireEvent.click(theme);

    await waitFor(() =>
      expect(store.getState().voicePlan?.utterance).toBe('make the theme light now please'),
    );
    expect(screen.queryByRole('listbox', { name: 'Nearest commands' })).toBeNull();
  });

  it('keeps a failed phrase so you can fix it and send it again', async () => {
    render(<VoicePage />);
    type({ text: 'paint the build green' });
    await waitFor(() => expect(voiceTurnListOf({ state: store.getState() })).toHaveLength(1));
    expect(document.querySelector('[data-voice-transcript]')?.textContent).toBe(
      'paint the build greenTyped',
    );
    screen.getByText('“paint the build green”: No command matches these words.');
    const earlier = screen.getByRole('region', { name: NAMES.earlierVoiceCommands });
    within(earlier).getByRole('button', { name: NAMES.retryVoiceCommand });

    fireEvent.focus(box());
    expect(screen.getByDisplayValue('paint the build green')).toBe(box());
    type({ text: 'switch to light theme' });

    await waitFor(() => expect(themeOf()).toBe('light'));
    expect(voiceTurnListOf({ state: store.getState() }).map((entry) => entry.said)).toEqual([
      'switch to light theme',
      'paint the build green',
    ]);
  });

  it('keeps Earlier after a restart, read once by the shell bridge', async () => {
    render(<VoicePage />);
    type({ text: 'switch to light theme' });
    await waitFor(() => expect(themeOf()).toBe('light'));
    cleanup();

    store.setState({ voiceTurns: {}, voiceTurnIds: [], voicePlan: null, undoStack: [] });
    renderWithBridge();

    const earlier = await screen.findByRole('region', { name: NAMES.earlierVoiceCommands });
    within(earlier).getByText('“switch to light theme”');
    within(earlier).getByRole('button', { name: NAMES.undoVoiceCommand });
  });

  it('confirms on the focused verb, and the step runs only then', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    render(<VoicePage />);

    const verb = screen.getByRole('button', { name: 'Send' });
    expect(document.activeElement).toBe(verb);
    screen.getByText('Say yes or press Enter. Esc cancels.');
    expect(kit.log).toEqual([]);

    fireEvent.click(verb);

    await waitFor(() => expect(kit.log).toEqual([`send:${B.id}`]));
  });

  it('confirms with Enter at page level after a click elsewhere on the page', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    render(<VoicePage />);
    act(() => page().focus());

    fireEvent.keyDown(page(), { key: 'Enter' });

    await waitFor(() => expect(kit.log).toEqual([`send:${B.id}`]));
  });

  it('cancels the confirm on Esc wherever focus is, and skips the rest', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      utterance: 'send then mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.send', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: B.id } },
      ],
    });
    render(<VoicePage />);
    act(() => page().focus());

    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'));
    expect(kit.log).toEqual([]);
  });

  it('gives focus back to the box after the confirm closes', async () => {
    const kit = voiceTestKit({ store });
    render(<VoicePage />);
    act(() => box().focus());
    await act(async () => {
      await store.getState().startPlan({
        utterance: 'send it',
        ports: kit.ports,
        steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
      });
    });
    const verb = screen.getByRole('button', { name: 'Send' });
    expect(document.activeElement).toBe(verb);

    fireEvent.click(verb);

    await waitFor(() => expect(kit.log).toEqual([`send:${B.id}`]));
    await waitFor(() => expect(document.activeElement).toBe(box()));
  });

  it('stops the steps not started yet with Stop, and reads Working until then', async () => {
    const kit = startHold();
    render(<VoicePage />);
    await waitFor(() => expect(kit.log).toEqual([`hold:start:${B.id}`]));
    expect(micWord()).toBe('Working');

    fireEvent.click(screen.getByRole('button', { name: NAMES.stopVoicePlan }));
    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'));
    kit.release();

    await waitFor(() => expect(kit.log).toEqual([`hold:start:${B.id}`, `hold:end:${B.id}`]));
    expect(store.getState().voicePlan?.steps[1]?.status).toBe('skipped');
    expect(micWord()).toBe('Ready');
  });

  it('stops a running plan with Esc too', async () => {
    const kit = startHold();
    render(<VoicePage />);
    await waitFor(() => expect(kit.log).toEqual([`hold:start:${B.id}`]));

    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'));
    kit.release();
    await waitFor(() => expect(kit.log).toHaveLength(2));
    expect(kit.log).not.toContain(`mark:${B.id}`);
  });

  it('clears a typed draft on the first Esc and stops the plan on the second', async () => {
    const kit = startHold();
    render(<VoicePage />);
    await waitFor(() => expect(kit.log).toEqual([`hold:start:${B.id}`]));
    act(() => box().focus());
    fireEvent.change(box(), { target: { value: 'open the board' } });

    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() =>
      expect(document.querySelector<HTMLInputElement>('[data-voice-input]')?.value).toBe(''),
    );
    expect(store.getState().voicePlan?.status).toBe('running');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'));
    kit.release();
    await waitFor(() => expect(kit.log).toHaveLength(2));
  });

  it('names the shortcut as separate keys, with the word Space, in the box and its hint', () => {
    render(<VoicePage />);
    const keys = shortcutKeysOf({ id: 'voice.talk' });

    expect(keys.at(-1)).toBe('Space');
    expect(box().getAttribute('placeholder')).toBe(
      `Hold ${keys.join(' ')} and speak, or type what you want done`,
    );
    expect(document.querySelectorAll('kbd')).toHaveLength(keys.length);
    expect(document.body.textContent).not.toContain('␣');
  });

  it('keeps the list of every command one click away once Earlier has a row', async () => {
    render(<VoicePage />);
    type({ text: 'switch to light theme' });
    await waitFor(() => expect(themeOf()).toBe('light'));

    fireEvent.click(
      await screen.findByRole('button', {
        name: `${NAMES.seeEveryCommand} (${commandCountOf({ commands: COMMAND_MAP })})`,
      }),
    );

    expect(document.querySelectorAll('[data-voice-commands] li').length).toBeGreaterThan(0);
  });

  it('picks a candidate with the number key and moves focus to the first option', async () => {
    const kit = await askWhich({ candidates: TWO });
    render(<VoicePage />);

    const options = screen.getAllByRole('option');
    expect(document.activeElement).toBe(options[0]);
    within(options[0] ?? page()).getByText('payments-api · 2h ago');
    screen.getByText('Say the number or press 1 or 2');

    fireEvent.keyDown(options[0] ?? page(), { key: '2' });

    await waitFor(() => expect(kit.log).toEqual([`mark:${A.id}`]));
  });

  it('picks the third of three candidates with key 3 at page level', async () => {
    const kit = await askWhich({
      candidates: [
        ...TWO,
        { label: 'Ship notify-relay', detail: 'notify-relay · 3d ago', value: B.id },
      ],
    });
    render(<VoicePage />);
    screen.getByText('Say the number or press 1 to 3');
    act(() => page().focus());

    fireEvent.keyDown(page(), { key: '3' });

    await waitFor(() => expect(kit.log).toEqual([`mark:${B.id}`]));
  });

  it('cancels the question with Esc and gives focus back', async () => {
    const kit = await askWhich({ candidates: TWO });
    render(<VoicePage />);

    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'));
    expect(kit.log).toEqual([]);
    expect(screen.queryByRole('listbox')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(box()));
  });

  it('shows a failed step with its reason and retries it', async () => {
    const kit = voiceTestKit({ store });
    kit.failNext({ times: 1 });
    await store.getState().startPlan({
      utterance: 'flake',
      ports: kit.ports,
      steps: [{ commandId: 'test.flaky', args: { sessionId: B.id } }],
    });
    render(<VoicePage />);

    screen.getByText('The host said no.');
    fireEvent.click(screen.getByRole('button', { name: NAMES.retryVoiceStep }));

    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('done'));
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

    expect(screen.getByRole('button', { name: NAMES.holdToTalk }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(box().getAttribute('placeholder')).toBe(NAMES.voicePhraseTypeOnly);
    fireEvent.click(screen.getByRole('button', { name: NAMES.openSystemSettings }));
    await waitFor(() =>
      expect(callsTo({ command: 'open_privacy_settings' }).map((call) => call[1])).toEqual([
        { pane: 'microphone' },
      ]),
    );

    type({ text: 'switch to light theme' });
    await waitFor(() => expect(themeOf()).toBe('light'));
  });

  it('opens the keyboard shortcuts to change the talk key', async () => {
    render(<VoicePage />);

    fireEvent.click(screen.getByRole('button', { name: 'Change the talk key' }));

    await waitFor(() =>
      expect(store.getState().appStudio).toMatchObject({
        kind: 'settings',
        focus: { scope: 'app', section: 'shortcuts' },
      }),
    );
  });

  it('tells you the speech model is downloading and lets you type', () => {
    store.setState({ voiceMic: 'downloading' });
    render(<VoicePage />);

    screen.getByText('The speech model is downloading. Typing works now.');
    expect(box().getAttribute('placeholder')).toBe(NAMES.voicePhraseTypeOnly);
    expect(screen.queryByText('Hold')).toBeNull();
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

  it('switches the speech language from the head and keeps it after a restart', async () => {
    store.setState({ voiceLanguage: { choice: 'auto', detected: 'it' } });
    render(<VoicePage />);

    fireEvent.click(screen.getByRole('combobox', { name: NAMES.speechLanguage }));
    fireEvent.click(await screen.findByRole('option', { name: /German/ }));

    await waitFor(() => expect(store.getState().voiceLanguage.choice).toBe('de'));
    store.setState({ voiceLanguage: { choice: 'auto', detected: null }, settings: {} });
    expect(await store.getState().loadVoiceLanguage()).toBe(true);
    expect(store.getState().voiceLanguage.choice).toBe('de');
  });

  it('keeps the old language when saving it fails, and a second pick saves it', async () => {
    const saveSetting = store.getState().saveSetting;
    store.setState({
      voiceLanguage: { choice: 'it', detected: null },
      saveSetting: async () => {
        throw new Error('disk full');
      },
    });

    expect(await store.getState().setVoiceLanguage({ choice: 'de' })).toBe(false);

    expect(store.getState().voiceLanguage.choice).toBe('it');

    store.setState({ saveSetting });
    expect(await store.getState().setVoiceLanguage({ choice: 'de' })).toBe(true);
    expect(store.getState().voiceLanguage.choice).toBe('de');
  });

  it('cancels listening with Esc: the capture is dropped and nothing runs', async () => {
    stubStoryInvoke({
      voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
      voice_engine_warm: () => undefined,
      voice_capture_cancel: () => null,
      voice_capture_stop: () => null,
    });
    renderWithBridge();
    const mic = screen.getByRole('button', { name: NAMES.holdToTalk });
    expect(mic.getAttribute('aria-keyshortcuts')).toBe('Alt+Space');

    fireEvent.keyDown(mic, { key: ' ' });
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));
    expect(store.getState().voiceMic).toBe('listening');
    screen.getByRole('meter', { name: NAMES.voiceLevel });

    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.keyUp(mic, { key: ' ' });

    await waitFor(() =>
      expect(callsTo({ command: 'voice_capture_cancel' }).map((call) => call[1])).toEqual([
        { captureId: 'voice-capture-1' },
      ]),
    );
    expect(callsTo({ command: 'voice_capture_stop' })).toEqual([]);
    expect(store.getState().voiceMic).toBe('ready');
    expect(store.getState().voiceHeard).toBeNull();
  });

  it('holds to talk on the focused mic button with Enter as well as Space', async () => {
    stubStoryInvoke({
      voice_capture_start: () => ({ captureId: 'voice-capture-2' }),
      voice_engine_warm: () => undefined,
      voice_capture_stop: () => null,
    });
    renderWithBridge();
    const mic = screen.getByRole('button', { name: NAMES.holdToTalk });

    fireEvent.keyDown(mic, { key: 'Enter' });
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(1));
    fireEvent.keyUp(mic, { key: 'Enter' });

    await waitFor(() =>
      expect(callsTo({ command: 'voice_capture_stop' }).map((call) => call[1])).toEqual([
        { captureId: 'voice-capture-2' },
      ]),
    );
  });

  it('goes back to Ready on window focus once the microphone is allowed', async () => {
    stubStoryInvoke({ voice_mic_permission: () => 'denied', voice_engine_warm: () => undefined });
    store.setState({ voiceMic: 'blocked' });
    renderWithBridge();

    fireEvent.focus(window);
    await waitFor(() => expect(callsTo({ command: 'voice_mic_permission' })).toHaveLength(1));
    expect(micWord()).toBe('Microphone blocked');

    stubStoryInvoke({ voice_mic_permission: () => 'granted', voice_engine_warm: () => undefined });
    fireEvent.focus(window);

    await waitFor(() => expect(micWord()).toBe('Ready'));
    expect(screen.getByRole('button', { name: NAMES.holdToTalk }).hasAttribute('disabled')).toBe(
      false,
    );
  });
});
