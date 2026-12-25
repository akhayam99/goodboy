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
import { VOICE_CARD_SCENES } from './voiceCard';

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

const SCENES: Readonly<Record<string, ComponentType>> = VOICE_CARD_SCENES;

const CARD_TEXT: ReadonlyArray<readonly [string, string]> = [
  ['listening', 'Listening'],
  ['live', 'merge the payments-api'],
  ['working', 'merge the payments-api branch into main'],
  ['question', 'Two branches match payments-api. Which one?'],
  ['confirm', 'Merge payments-api into main?'],
  ['done', 'Filtered board by payments-api'],
  ['answer', 'Two sessions wait on you'],
  ['failed', 'Claude and Codex took too long to answer.'],
  ['unheard', 'I did not catch that. Say it again.'],
  ['notice', 'macOS is blocking the microphone for Goodboy.'],
];

describe('the voice card scenes', () => {
  it('registers every state with its dark twin, the working row and the picker', () => {
    const expected = [
      ...CARD_TEXT.map(([state]) => `voice-card-${state}`),
      'voice-working-row',
      'voice-box-picker',
    ].flatMap((id) => [id, `${id}-dark`]);

    expect(Object.keys(VOICE_CARD_SCENES).sort()).toEqual(expected.sort());
  });

  it.each(
    CARD_TEXT.flatMap(([state, text]) => [`${state}`, `${state}-dark`].map((id) => [id, text])),
  )('draws the %s card over the board', async (id, text) => {
    const Scene: ComponentType | undefined = SCENES[`voice-card-${id}`];
    if (Scene === undefined) {
      throw new Error(`no scene ${id}`);
    }
    render(<Scene />);

    const card = await screen.findByRole('region', { name: 'Goodboy' }, WAIT);
    expect(card.textContent).toContain(text);
  });

  it('shows the glyph and the model name in the working row', async () => {
    const Scene = VOICE_CARD_SCENES['voice-working-row'];
    render(<Scene />);

    await screen.findByText('GPT-5.6 Luna', { exact: false }, WAIT);
    expect(document.querySelector('[data-assistant-working] svg')).not.toBeNull();
  });

  it('shows the picker with Auto in the box', async () => {
    const Scene = VOICE_CARD_SCENES['voice-box-picker'];
    render(<Scene />);

    const trigger = await screen.findByRole('button', { name: /^Model for Goodboy:/ }, WAIT);
    expect(trigger.textContent).toMatch(/^Auto/);
  });
});
