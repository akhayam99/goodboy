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
vi.mock('../../loadAssistantPane', () => ({ loadAssistantPane: () => Promise.resolve() }));
vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TOP_BAR_CONTROL } from '@goodboy/ui';
import {
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { hearListenState } from '../../listening/hearListenState';
import { ListenButton } from '.';

const LISTEN = 'voice-listen-1';

let store: StoryStore;

const callsTo = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).map((call) => call[1]);

const buttons = (): ReadonlyArray<HTMLElement> => screen.getAllByRole('button');

type ClickParams = {
  readonly index: number;
};

const clickMic = ({ index }: ClickParams): void => {
  const mic = buttons()[index];
  if (mic === undefined) {
    throw new Error(`no microphone button at ${index}`);
  }
  fireEvent.click(mic);
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    voice_engine_warm: null,
    voice_listen_start: () => ({ listenId: LISTEN }),
    voice_listen_stop: () => null,
    voice_listen_pause: () => null,
  });
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});

afterEach(() => {
  cleanup();
});

describe('the microphone button', () => {
  it('is quiet when off and names the action and the key', () => {
    render(<ListenButton place="bar" />);
    const mic = screen.getByRole('button', {
      name: `Start listening (${shortcutGlyphs('voice.talk')})`,
    });

    expect(mic.getAttribute('aria-pressed')).toBe('false');
    expect(mic.getAttribute('data-listen-button')).toBe('off');
    expect(mic.querySelector('[data-listen-bars]')).toBeNull();
  });

  it('one click turns it on in the bar and in the message box at once, and a second turns it off', async () => {
    render(
      <>
        <ListenButton place="bar" />
        <ListenButton place="composer" />
      </>,
    );
    clickMic({ index: 1 });

    await waitFor(() =>
      expect(buttons().map((mic) => mic.getAttribute('data-listen-button'))).toEqual(['on', 'on']),
    );
    const stop = `Stop listening (${shortcutGlyphs('voice.talk')})`;
    expect(buttons().map((mic) => mic.getAttribute('aria-label'))).toEqual([stop, stop]);
    expect(callsTo('voice_listen_start')).toHaveLength(1);
    await waitFor(() => expect(store.getState().voiceListening?.listenId).toBe(LISTEN));

    clickMic({ index: 0 });

    expect(buttons().map((mic) => mic.getAttribute('data-listen-button'))).toEqual(['off', 'off']);
    expect(callsTo('voice_listen_stop')).toHaveLength(1);
  });

  it('shows off, on and paused as three looks of the one button', async () => {
    render(<ListenButton place="bar" />);
    expect(screen.getByRole('button').getAttribute('data-listen-button')).toBe('off');
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('false');
    expect(TOP_BAR_CONTROL.heightPx).toBe(28);

    fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(store.getState().voiceListening?.listenId).toBe(LISTEN));
    const on = screen.getByRole('button');
    expect(on.getAttribute('data-listen-button')).toBe('on');
    expect(on.getAttribute('data-variant')).toBe('outline');
    expect(on.querySelector('[data-listen-bars]')).not.toBeNull();

    act(() =>
      hearListenState({
        listen: { listenId: LISTEN, state: 'paused' },
        getState: store.getState,
      }),
    );
    const paused = screen.getByRole('button');
    expect(paused.getAttribute('data-listen-button')).toBe('paused');
    expect(paused.getAttribute('aria-pressed')).toBe('true');
    expect(paused.getAttribute('data-variant')).toBe('ghost');
  });

  it('draws taller bars for a louder voice', async () => {
    render(<ListenButton place="bar" />);
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(store.getState().voiceListening?.listenId).toBe(LISTEN));
    const heights = (): ReadonlyArray<number> =>
      [...document.querySelectorAll('[data-listen-bars] rect')].map((bar) =>
        Number(bar.getAttribute('height')),
      );
    const quiet = heights();

    act(() => store.getState().setVoiceLevel({ level: 0.4 }));

    expect(heights().every((height, index) => height > (quiet[index] ?? 0))).toBe(true);
  });
});
