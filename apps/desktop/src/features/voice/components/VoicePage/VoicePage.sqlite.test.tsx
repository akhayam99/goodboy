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
import { listVoiceHistory } from '@goodboy/db/voice-history';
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
import { COMMAND_MAP } from '../../../commands/map/commandMap';
import { commandCountOf } from '../../commandCountOf';
import { VoiceControlBridge } from '../VoiceControlBridge';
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
  stubStoryInvoke({ open_privacy_settings: () => null });
  store.setState({ sessions: [A, B], currentSessionId: A.id });
});

afterEach(() => {
  cleanup();
});

const box = () => screen.getByRole('textbox', { name: NAMES.voicePhrase });

const type = (text: string): void => {
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.keyDown(box(), { key: 'Enter' });
};

const privacyCalls = () =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === 'open_privacy_settings');

describe('the Voice control page', () => {
  it('shows examples by area and the count of every command from one function', async () => {
    render(<VoicePage />);

    expect(screen.getByRole('heading', { name: NAMES.voiceControl })).toBeTruthy();
    const every = screen.getByRole('button', {
      name: `${NAMES.seeEveryCommand} (${commandCountOf({ commands: COMMAND_MAP })})`,
    });
    fireEvent.click(every);
    expect(every.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Use the phrase switch to light theme' }));
    expect(screen.getByDisplayValue('switch to light theme')).toBe(box());
  });

  it('runs a typed phrase, saves it, and undoes it from the head of the steps', async () => {
    render(<VoicePage />);
    type('switch to light theme');

    await waitFor(() => expect(screen.getByText('1 step done')).toBeTruthy());
    expect(themeOf()).toBe('light');
    const rows = await listVoiceHistory({ db: storySqlite() });
    expect(rows.map((row) => [row.said, row.source, row.status])).toEqual([
      ['switch to light theme', 'typed', 'done'],
    ]);

    fireEvent.click(screen.getByRole('button', { name: NAMES.undoVoiceCommand }));

    await waitFor(() => expect(themeOf()).toBe('dark'));
    await waitFor(() => expect(store.getState().voiceHistory[0]?.status).toBe('undone'));
    expect(document.querySelector('[data-voice-note]')?.textContent).toBe('Undone');
    expect(screen.queryByRole('button', { name: NAMES.undoVoiceCommand })).toBeNull();
  });

  it('says plainly when no command matches and offers a retry in Earlier', async () => {
    render(<VoicePage />);
    type('paint the build green');

    await waitFor(() =>
      expect(
        screen.getByText('“paint the build green”: No command matches these words.'),
      ).toBeTruthy(),
    );
    const earlier = screen.getByRole('region', { name: NAMES.earlierVoiceCommands });
    expect(within(earlier).getByRole('button', { name: NAMES.retryVoiceCommand })).toBeTruthy();
  });

  it('keeps Earlier after a restart, read once by the shell bridge', async () => {
    render(<VoicePage />);
    type('switch to light theme');
    await waitFor(() => expect(themeOf()).toBe('light'));
    cleanup();

    store.setState({ voiceHistory: [], voicePlan: null, undoStack: [] });
    render(
      <>
        <VoiceControlBridge />
        <VoicePage />
      </>,
    );

    const earlier = await screen.findByRole('region', { name: NAMES.earlierVoiceCommands });
    expect(within(earlier).getByText('“switch to light theme”')).toBeTruthy();
    expect(within(earlier).getByRole('button', { name: NAMES.undoVoiceCommand })).toBeTruthy();
  });

  it('confirms on Enter of the focused verb, and the step runs only then', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      planId: 'c1',
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    render(<VoicePage />);

    const verb = screen.getByRole('button', { name: 'Send' });
    expect(document.activeElement).toBe(verb);
    expect(kit.log).toEqual([]);

    fireEvent.click(verb);

    await waitFor(() => expect(kit.log).toEqual([`send:${B.id}`]));
  });

  it('cancels on Esc and skips the rest', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      planId: 'c2',
      utterance: 'send then mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.send', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: B.id } },
      ],
    });
    render(<VoicePage />);

    fireEvent.keyDown(screen.getByRole('button', { name: 'Send' }), { key: 'Escape' });

    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'));
    expect(kit.log).toEqual([]);
  });

  it('picks a candidate with the number key and moves focus to the list', async () => {
    const kit = voiceTestKit({ store });
    const ports = {
      ...kit.ports,
      resolveArgs: resolveArgsDouble({
        names: {},
        ambiguous: {
          webhook: {
            question: 'Which session?',
            candidates: [
              { label: 'Retry the webhook', detail: 'payments-api', value: B.id },
              { label: 'Fix the rounding drift', detail: 'ledger-core', value: A.id },
            ],
          },
        },
      }),
    };
    await store.getState().startPlan({
      planId: 'k1',
      utterance: 'mark the webhook one',
      ports,
      steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'webhook' } } }],
    });
    render(<VoicePage />);

    const list = screen.getByRole('listbox', { name: 'Which session?' });
    expect(document.activeElement).toBe(list);
    expect(screen.getByText('Say the number or press 1 or 2')).toBeTruthy();

    fireEvent.keyDown(list, { key: '2' });

    await waitFor(() => expect(kit.log).toEqual([`mark:${A.id}`]));
  });

  it('shows a failed step with its reason and retries it', async () => {
    const kit = voiceTestKit({ store });
    kit.failNext({ times: 1 });
    await store.getState().startPlan({
      planId: 'f1',
      utterance: 'flake',
      ports: kit.ports,
      steps: [{ commandId: 'test.flaky', args: { sessionId: B.id } }],
    });
    render(<VoicePage />);

    expect(screen.getByText('The host said no.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: NAMES.retryVoiceStep }));

    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('done'));
  });

  it('names every mic state in words', () => {
    render(<VoicePage />);

    const words = (['ready', 'listening', 'working', 'blocked', 'downloading'] as const).map(
      (mic) => {
        act(() => store.getState().setVoiceMic({ mic }));
        return document.querySelector('[data-voice-mic]')?.textContent;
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
    fireEvent.click(screen.getByRole('button', { name: NAMES.openSystemSettings }));
    await waitFor(() =>
      expect(privacyCalls().map((call) => call[1])).toEqual([{ pane: 'microphone' }]),
    );

    type('switch to light theme');
    await waitFor(() => expect(themeOf()).toBe('light'));
  });

  it('tells you the speech model is downloading and lets you type', () => {
    store.setState({ voiceMic: 'downloading' });
    render(<VoicePage />);

    expect(
      screen.getByText('The speech model is downloading, so the microphone waits.'),
    ).toBeTruthy();
    expect(box()).toBeTruthy();
  });

  it('switches the speech language from the head', async () => {
    store.setState({ voiceLanguage: { choice: 'auto', detected: 'it' } });
    render(<VoicePage />);

    fireEvent.click(screen.getByRole('button', { name: NAMES.speechLanguage }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /German/ }));

    expect(store.getState().voiceLanguage.choice).toBe('de');
  });
});
