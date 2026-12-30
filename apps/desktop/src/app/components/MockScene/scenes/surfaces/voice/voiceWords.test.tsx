// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import type { ComponentType } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { VOICE_WORDS_SCENES } from './voiceWords';

const WAIT = { timeout: 8_000 };

const SCENES: Readonly<Record<string, ComponentType>> = VOICE_WORDS_SCENES;

type DrawParams = {
  readonly name: string;
};

const draw = ({ name }: DrawParams): void => {
  const Scene = SCENES[name];
  if (Scene === undefined) {
    throw new Error(`no scene ${name}`);
  }
  render(<Scene />);
};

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

describe('the scenes of the words you use', () => {
  it.each([
    ['one', 1],
    ['many', 200],
    ['long', 3],
  ])('draws the list with %s', async (seed, count) => {
    draw({ name: `voice-words-${seed}` });
    const list = await screen.findByRole('list', { name: 'Words you use' }, WAIT);
    expect(within(list).getAllByRole('listitem')).toHaveLength(count);
  });

  it('draws the empty list in one line', async () => {
    draw({ name: 'voice-words-empty-dark' });
    expect((await screen.findByText(/^No words yet/, undefined, WAIT)).tagName).toBe('P');
  });

  it.each(['area', 'line', 'long'])('draws the hint near the %s field', async (field) => {
    draw({ name: `word-hint-${field}` });
    expect((await screen.findByText(/^Remember .+\?$/, undefined, WAIT)).tagName).toBe('P');
  });
});
