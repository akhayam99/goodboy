// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { useNowSessions } from '../../../../../../shared/hooks/useNowSessions';
import { ASSISTANT_SCENES } from './assistant';
import { waitingAnswerOf } from './waitingAnswerOf';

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
  ['assistant-action', 'Filtered board by payments-api'],
  ['assistant-wide', 'wait on you.'],
  ['assistant-listening', 'which sessions wait'],
  ['assistant-listening-paused', 'Filtered board by payments-api'],
  ['assistant-listening-stopped', 'Stopped listening after a quiet minute.'],
  ['assistant-confirm', 'Merge payments-api#318 Retry failed charges?'],
  ['assistant-confirm-typed', 'Merge payments-api#318 Retry failed charges?'],
  ['assistant-confirm-group', 'and ledger-core#57 Round the totals?'],
  ['assistant-confirm-refused', "isn't enough. Say “mergia”."],
  ['assistant-steps', 'Merge payments-api#318 Retry failed charges?'],
  ['assistant-steps-running', 'Merging payments-api#318 Retry failed charges'],
  ['assistant-steps-done', 'Filtered board by payments-api and archived Retry failed charges'],
  ['assistant-choice', 'Two sessions match "retry". Which one?'],
  ['assistant-failed', '2 tests failed in ledger.spec'],
  ['assistant-answer', 'wait on you.'],
  ['assistant-failover', 'wait on you.'],
  ['assistant-mail', 'Nora chiede se'],
  ['assistant-conversation', 'Read the terminal'],
  ['assistant-interrupted', 'Replaced by a newer phrase.'],
];

describe('the Fido pane scenes', () => {
  it('registers one scene per state of the pane', () => {
    expect(Object.keys(ASSISTANT_SCENES).sort()).toEqual(EXPECTED.map(([id]) => id).sort());
  });

  it.each(EXPECTED)('draws %s in the dock', async (id, text) => {
    const Scene = ASSISTANT_SCENES[id];
    render(<Scene />);

    const matches = await screen.findAllByText(text, { exact: false }, WAIT);
    expect(matches.length).toBeGreaterThan(0);
    screen.getByRole('textbox', { name: 'Talk to Fido' });
  });

  it.each(['assistant-answer', 'assistant-wide'] as const)(
    'answers %s with the sessions the board marks Needs you, and their count',
    async (id) => {
      const Scene = ASSISTANT_SCENES[id];
      render(<Scene />);
      const answer = await screen.findByText(/wait on you|waits on you/, {}, WAIT);
      const { result } = renderHook(() => useNowSessions({}));
      const waiting = result.current.needsYou;

      expect(waiting.length).toBeGreaterThan(0);
      expect(answer.textContent).toBe(waitingAnswerOf({ count: waiting.length }));
      const turn = answer.closest('[data-assistant-turn]') ?? document.body;
      const refs = [...turn.querySelectorAll('[data-assistant-ref]')].map((row) => row.textContent);
      expect(refs).toHaveLength(waiting.length);
      for (const session of waiting) {
        expect(refs.some((text) => (text ?? '').includes(session.goal))).toBe(true);
      }
    },
  );

  it.each([
    ['assistant-listening', 'on', 'Stop listening'],
    ['assistant-listening-paused', 'paused', 'Stop listening'],
    ['assistant-listening-stopped', 'off', 'Start listening'],
    ['assistant-empty', 'off', 'Start listening'],
  ] as const)('draws the top bar microphone of %s as %s', async (id, look, name) => {
    const Scene = ASSISTANT_SCENES[id];
    render(<Scene />);

    await screen.findByRole('textbox', { name: 'Talk to Fido' }, WAIT);
    const mics = [...document.querySelectorAll('[data-listen-button]')];
    expect(mics.map((mic) => mic.getAttribute('data-listen-place')).sort()).toEqual([
      'bar',
      'composer',
    ]);
    expect(mics.map((mic) => mic.getAttribute('data-listen-button'))).toEqual([look, look]);
    expect(mics.every((mic) => (mic.getAttribute('aria-label') ?? '').startsWith(name))).toBe(true);
  });
});
