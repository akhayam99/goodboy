// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { ASSISTANT_SCENES } from './assistant';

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

type SceneId = keyof typeof ASSISTANT_SCENES;

const EXPECTED: ReadonlyArray<readonly [SceneId, string]> = [
  ['assistant-empty', 'Say or type what you want done'],
  ['assistant-thinking', 'Thinking'],
  ['assistant-working', 'Looking at the lead of payments-api'],
  ['assistant-action', 'Filter board by payments-api'],
  ['assistant-wide', 'Three sessions wait on you.'],
  ['assistant-confirm', 'Merge pull request #318 into main?'],
  ['assistant-choice', 'Two sessions match "retry". Which one?'],
  ['assistant-failed', '2 tests failed in ledger.spec'],
  ['assistant-answer', 'Three sessions wait on you.'],
  ['assistant-failover', 'gpt-5.6-luna · low'],
  ['assistant-interrupted', 'Replaced by a newer phrase.'],
];

describe('the Goodboy pane scenes', () => {
  it('registers one scene per state of the pane', () => {
    expect(Object.keys(ASSISTANT_SCENES).sort()).toEqual(EXPECTED.map(([id]) => id).sort());
  });

  it.each(EXPECTED)('draws %s in the dock', async (id, text) => {
    const Scene = ASSISTANT_SCENES[id];
    render(<Scene />);

    const matches = await screen.findAllByText(text, { exact: false }, WAIT);
    expect(matches.length).toBeGreaterThan(0);
    screen.getByRole('textbox', { name: 'Talk to Goodboy' });
  });
});
