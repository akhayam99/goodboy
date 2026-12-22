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

type EngineLoad = {
  isFailing: boolean;
  gate: Promise<void> | null;
  calls: number;
  portsOf: (() => VoicePorts) | null;
};

const engineLoad = vi.hoisted((): EngineLoad => ({
  isFailing: false,
  gate: null,
  calls: 0,
  portsOf: null,
}));

vi.mock('../../loadVoiceEngine', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../loadVoiceEngine')>();
  return {
    loadVoiceEngine: async () => {
      engineLoad.calls += 1;
      const gate = engineLoad.gate;
      if (gate !== null) {
        await gate;
      }
      if (engineLoad.isFailing) {
        throw new Error('voice chunk missing');
      }
      const engine = await actual.loadVoiceEngine();
      const portsOf = engineLoad.portsOf;
      return portsOf === null ? engine : { ...engine, portsOf };
    },
  };
});

import type { VoicePorts } from '../../../commands/voicePorts';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
import { COMMAND_MAP } from '../../../commands/map/commandMap';
import { resolveSpokenArgs } from '../../../commands/resolve/resolveSpokenArgs';
import { hearTranscript } from '../../hearTranscript';
import { loadVoiceEngine } from '../../loadVoiceEngine';
import { seedUnderstand } from '../../seedUnderstand';
import { VoiceControlBridge } from '../VoiceControlBridge';
import { voiceTurnListOf } from '../../../../test/voiceTurnListOf';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const PHRASE = 'switch to light theme';
const UNLOADED = `“${PHRASE}”: Voice couldn't load.`;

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
  engineLoad.isFailing = false;
  engineLoad.gate = null;
  engineLoad.calls = 0;
  engineLoad.portsOf = () => ({
    ...voiceTestKit({ store }).ports,
    commands: COMMAND_MAP,
    understand: seedUnderstand,
    resolveArgs: resolveSpokenArgs,
  });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  stubStoryInvoke({
    voice_capture_start: () => ({ captureId: 'voice-capture-1' }),
    voice_engine_warm: () => undefined,
    voice_capture_stop: () => null,
    voice_capture_cancel: () => null,
  });
  store.setState({ sessions: [A], currentSessionId: A.id });
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

type CallParams = {
  readonly command: string;
};

type SayParams = {
  readonly text: string;
};

const callsTo = ({ command }: CallParams) =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command);

const holdAndSay = async ({ text }: SayParams): Promise<void> => {
  const before = callsTo({ command: 'voice_capture_start' }).length;
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Space', altKey: true, cancelable: true }),
    );
  });
  await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(before + 1));
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', altKey: true }));
  });
  act(() => store.getState().setVoiceMic({ mic: 'ready' }));
  await act(async () => {
    await hearTranscript({
      transcript: {
        captureId: 'voice-capture-1',
        committed: text,
        pendingWords: 0,
        language: 'en',
        isFinal: true,
      },
      getState: store.getState,
      loadPorts: () =>
        loadVoiceEngine().then((engine) =>
          engine.portsOf({ env: voiceTestKit({ store }).ports.env }),
        ),
    });
  });
};

const renderBar = () =>
  render(
    <>
      <VoiceControlBridge />
      <CommandCenter />
    </>,
  );

const searchName = () => `${NAMES.searchOrRun} (${shortcutGlyphs('palette.open')})`;
const pillText = () =>
  document.querySelector('[data-voice-pill="unloaded"] span')?.textContent ?? null;
const retryButton = () => screen.getByRole('button', { name: NAMES.retryVoiceCommand });
const runsOf = ({ text }: SayParams) =>
  voiceTurnListOf({ state: store.getState() }).filter((entry) => entry.said === text).length;

describe('a voice engine that cannot load', () => {
  it("shows Voice couldn't load on the pill and keeps the phrase", async () => {
    engineLoad.isFailing = true;
    renderBar();
    await holdAndSay({ text: PHRASE });

    expect(pillText()).toBe(UNLOADED);
    expect(document.querySelector('[data-voice-announce]')?.textContent).toBe(UNLOADED);
    expect(retryButton().textContent).toBe('Retry');
    expect(screen.queryByRole('button', { name: searchName() })).toBeNull();
    expect(store.getState().voiceHeard?.said).toBe(PHRASE);
    expect(themeOf()).toBe('dark');
  });

  it('runs the kept phrase exactly once when Retry loads the engine', async () => {
    engineLoad.isFailing = true;
    renderBar();
    await holdAndSay({ text: PHRASE });
    expect(pillText()).toBe(UNLOADED);

    engineLoad.isFailing = false;
    fireEvent.click(retryButton());
    await waitFor(() => expect(themeOf()).toBe('light'));
    await waitFor(() => expect(runsOf({ text: PHRASE })).toBe(1));
    expect(pillText()).toBeNull();
    expect(screen.queryByRole('button', { name: NAMES.retryVoiceCommand })).toBeNull();
  });

  it('shows the same message again when Retry fails, then runs once on the next Retry', async () => {
    engineLoad.isFailing = true;
    renderBar();
    await holdAndSay({ text: PHRASE });
    const callsBefore = engineLoad.calls;

    fireEvent.click(retryButton());
    await waitFor(() => expect(engineLoad.calls).toBe(callsBefore + 1));
    await waitFor(() => expect(pillText()).toBe(UNLOADED));
    expect(store.getState().voiceHeard?.said).toBe(PHRASE);
    expect(themeOf()).toBe('dark');
    expect(runsOf({ text: PHRASE })).toBe(0);

    engineLoad.isFailing = false;
    fireEvent.click(retryButton());
    await waitFor(() => expect(runsOf({ text: PHRASE })).toBe(1));
    expect(themeOf()).toBe('light');
  });

  it('clears the message on Esc and on Dismiss, and runs nothing', async () => {
    engineLoad.isFailing = true;
    renderBar();
    await holdAndSay({ text: PHRASE });

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    });
    expect(pillText()).toBeNull();
    expect(store.getState().voiceHeard).toBeNull();
    screen.getByRole('button', { name: searchName() });

    await holdAndSay({ text: PHRASE });
    fireEvent.click(screen.getByRole('button', { name: NAMES.dismissNotice }));
    expect(pillText()).toBeNull();
    expect(store.getState().voiceHeard).toBeNull();

    expect(themeOf()).toBe('dark');
    expect(runsOf({ text: PHRASE })).toBe(0);
  });

  it('drops a late Retry success once a newer phrase took the line', async () => {
    engineLoad.isFailing = true;
    renderBar();
    await holdAndSay({ text: PHRASE });
    const callsBefore = engineLoad.calls;
    engineLoad.isFailing = false;

    let open: () => void = () => undefined;
    engineLoad.gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    fireEvent.click(retryButton());
    await waitFor(() => expect(engineLoad.calls).toBe(callsBefore + 1));

    act(() => store.getState().voiceListen({ captureId: 'voice-capture-2', isFloating: true }));
    engineLoad.gate = null;
    await act(async () => {
      open();
      await Promise.resolve();
    });

    await waitFor(() => expect(store.getState().voiceHeard?.captureId).toBe('voice-capture-2'));
    expect(store.getState().voiceHeard?.verdict).toBe('listening');
    expect(themeOf()).toBe('dark');
    expect(runsOf({ text: PHRASE })).toBe(0);
  });
});
