// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import type { ComponentType } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { REPLY_VOICE_SCENES } from './replyVoice';

const WAIT = { timeout: 8_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
  document.documentElement.classList.remove('dark');
});

const SCENES: Readonly<Record<string, ComponentType>> = REPLY_VOICE_SCENES;

const ROWS: ReadonlyArray<readonly [string, string, boolean]> = [
  ['off', 'One download of 872 MB.', false],
  ['downloading', 'Downloading the Italian voice, 55% of 657 MB. Next: English.', true],
  ['failed', "Couldn't download the voice.", true],
  ['missing', '215 MB left to download.', true],
  ['ready', '872 MB on disk.', true],
  ['calls', 'Others can hear it', true],
];

const HEADS: ReadonlyArray<readonly [string, string]> = [
  ['on', 'true'],
  ['off', 'false'],
];

const CALLS: ReadonlyArray<readonly [string, string]> = [
  ['silent', 'Silent, you were in a call on Acme Meet.'],
  ['recording', 'Silent, a meeting was being recorded.'],
  ['question', 'Silent, someone in your call on Acme Meet could have answered.'],
  ['heard', 'They can hear this if you share audio or use speakers.'],
  ['speakers', 'They can hear this through your microphone.'],
];

const TWINS = ['', '-dark'] as const;

describe('the reply voice scenes', () => {
  it('registers every state with its dark twin', () => {
    const expected = [
      ...ROWS.map(([state]) => `reply-voice-row-${state}`),
      ...HEADS.map(([state]) => `reply-voice-head-${state}`),
      ...CALLS.map(([state]) => `reply-voice-call-${state}`),
    ].flatMap((id) => TWINS.map((twin) => `${id}${twin}`));

    expect(Object.keys(REPLY_VOICE_SCENES).sort()).toEqual(expected.sort());
  });

  it.each(ROWS.flatMap((row) => TWINS.map((twin) => [...row, twin] as const)))(
    'draws the row %s',
    async (state, text, isOn, twin) => {
      const Scene = SCENES[`reply-voice-row-${state}${twin}`];
      if (Scene === undefined) {
        throw new Error(`no scene for ${state}`);
      }
      render(<Scene />);

      await screen.findByText(text, { exact: false }, WAIT);
      expect(
        screen.getByRole('switch', { name: 'Read answers aloud' }).getAttribute('aria-checked'),
      ).toBe(String(isOn));
    },
  );

  it.each(CALLS.flatMap((call) => TWINS.map((twin) => [...call, twin] as const)))(
    'draws the card in a call %s',
    async (state, text, twin) => {
      const Scene = SCENES[`reply-voice-call-${state}${twin}`];
      if (Scene === undefined) {
        throw new Error(`no scene for ${state}`);
      }
      render(<Scene />);

      const card = await screen.findByRole('region', { name: 'Fido' }, WAIT);
      expect(card.textContent).toContain(text);
    },
  );

  it.each(HEADS.flatMap((head) => TWINS.map((twin) => [...head, twin] as const)))(
    'draws the chat head %s',
    async (state, pressed, twin) => {
      const Scene = SCENES[`reply-voice-head-${state}${twin}`];
      if (Scene === undefined) {
        throw new Error(`no scene for ${state}`);
      }
      render(<Scene />);

      const button = await screen.findByRole('button', { name: 'Read answers aloud' }, WAIT);
      expect(button.getAttribute('aria-pressed')).toBe(pressed);
    },
  );
});
