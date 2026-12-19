// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NAMES } from '../../../../../../shared/utils/names';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { VOICE_ANYWHERE_SCENES } from './voiceAnywhere';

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
});

type SceneId = keyof typeof VOICE_ANYWHERE_SCENES;

const EXPECTED: ReadonlyArray<readonly [SceneId, string]> = [
  ['voice-anywhere-listening', 'allow Lead to run'],
  ['assistant-peek-confirm', 'This time only'],
  ['assistant-peek-done', 'Switched to the dark theme'],
  ['assistant-peek-failed', 'Lead stopped waiting for this permission.'],
  ['assistant-peek-choice', 'Two sessions match retry. Which one?'],
];

describe('the voice from any page scenes', () => {
  it('registers one scene per state of the pill and the peek', () => {
    expect(Object.keys(VOICE_ANYWHERE_SCENES).sort()).toEqual(EXPECTED.map(([id]) => id).sort());
  });

  it.each(EXPECTED)('draws %s over the board, not on the Voice page', async (id, text) => {
    const Scene = VOICE_ANYWHERE_SCENES[id];
    render(<Scene />);

    const matches = await screen.findAllByText(text, { exact: false }, WAIT);
    expect(matches.length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: NAMES.voiceControl })).toBeNull();
  });

  it('shows Undo on the result line', async () => {
    const Scene = VOICE_ANYWHERE_SCENES['assistant-peek-done'];
    render(<Scene />);

    await screen.findByRole('button', { name: NAMES.undoVoiceCommand }, WAIT);
  });
});
