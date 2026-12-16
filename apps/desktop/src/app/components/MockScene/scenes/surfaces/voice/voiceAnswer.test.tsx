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
import { VOICE_ANSWER_SCENES } from './voiceAnswer';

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

type SceneId = keyof typeof VOICE_ANSWER_SCENES;

const EXPECTED: ReadonlyArray<readonly [SceneId, string]> = [
  ['voice-answer-status', 'New appointments card is in review'],
  ['voice-answer-list', '4 open sessions on the board'],
  ['voice-answer-checks', 'No: 1 of 3 checks failing on New appointments card'],
  ['voice-answer-stale', 'Not yet: 2 of 3 checks passed on New appointments card'],
  ['voice-answer-status-light', 'New appointments card is in review'],
  ['voice-answer-tracker', 'Linear'],
  ['voice-answer-tracker-light', 'Linear'],
];

describe('the voice answer scenes', () => {
  it('registers one scene per kind of answer', () => {
    expect(Object.keys(VOICE_ANSWER_SCENES).sort()).toEqual(EXPECTED.map(([id]) => id).sort());
  });

  it.each(EXPECTED)('draws %s as a card over the board', async (id, headline) => {
    const Scene = VOICE_ANSWER_SCENES[id];
    render(<Scene />);

    const matches = await screen.findAllByText(headline, { exact: false }, WAIT);
    expect(matches.length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: NAMES.voiceControl })).toBeNull();
  });

  it('lists rows that open their target on the list answer', async () => {
    const Scene = VOICE_ANSWER_SCENES['voice-answer-list'];
    render(<Scene />);

    const list = await screen.findByRole('list', { name: '4 open sessions on the board' }, WAIT);
    expect(list.querySelectorAll('button')).toHaveLength(4);
  });

  it('builds the tracker answer from the tracker rows, with the tasks newest first', async () => {
    const Scene = VOICE_ANSWER_SCENES['voice-answer-tracker'];
    render(<Scene />);

    await screen.findAllByText('New appointments card', { exact: false }, WAIT);
    const titles = [...document.querySelectorAll('li')].map((row) => row.textContent ?? '');
    const first = titles.findIndex((text) => text.includes('New appointments card'));
    const last = titles.findIndex((text) => text.includes('Retry the Harborline webhook'));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(last === -1 || first < last).toBe(true);
  });

  it('says how old a stale answer is and offers Refresh', async () => {
    const Scene = VOICE_ANSWER_SCENES['voice-answer-stale'];
    render(<Scene />);

    await screen.findByText(/^As of /, {}, WAIT);
    await screen.findByRole('button', { name: 'Refresh' }, WAIT);
  });
});
