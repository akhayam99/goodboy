// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { factCardOf } from '../../../../../../__tests__/helpers/factCard';
import { captureLocation } from '../../../../../../store/slices/navigation/captureLocation';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { STATE_WORD_SCENES } from './state-word';
import {
  STATE_WORD_FAILED_MOUNT_ID,
  STATE_WORD_SESSION_ID,
  stateWordAgentIdOf,
} from './stateWordSeed';

const WAIT = { timeout: 20_000 } as const;
const TEST_MS = 30_000;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
  await import('../../BoardSessionView');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  installFakeResizeObserver();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  clearSceneInvoke();
});

type MountParams = {
  readonly name: keyof typeof STATE_WORD_SCENES;
};

const mount = async ({ name }: MountParams): Promise<HTMLElement> => {
  const Scene = STATE_WORD_SCENES[name];
  render(<Scene />);
  return waitFor(() => {
    const word = document.querySelector<HTMLElement>('[data-session-state] button');
    if (word === null) {
      throw new Error('no state word');
    }
    return word;
  }, WAIT);
};

const press = async ({ word }: { readonly word: HTMLElement }): Promise<void> => {
  await act(async () => {
    fireEvent.click(word);
  });
};

const viewOf = () => {
  const { place } = captureLocation({ state: useAppStore.getState() });
  return place.at === 'session' ? place.view : null;
};

describe('the state under a session title', () => {
  it(
    'names who replied, shows the reply and opens it, and the word goes once it is seen',
    async () => {
      const word = await mount({ name: 'state-word-reply' });
      expect(word.textContent).toBe('New reply from Scribe');

      const card = factCardOf({ element: word });
      expect(card.title).toBe('Scribe');
      expect(card.text).toContain('ago');
      expect(card.text).toContain('merchants got a second credit');
      expect(card.rows).toEqual([['Model', 'Sonnet 5']]);

      await press({ word });
      await waitFor(() => expect(viewOf()?.agentId).toBe(stateWordAgentIdOf({ slug: 'scribe' })));
      await waitFor(() =>
        expect(
          useAppStore.getState().sessionPhaseRuns[STATE_WORD_SESSION_ID]?.[0]?.lastViewedAt,
        ).toBeDefined(),
      );
    },
    TEST_MS,
  );

  it(
    'counts several replies and says how many more stand behind the newest',
    async () => {
      const word = await mount({ name: 'state-word-replies' });
      expect(word.textContent).toBe('3 new replies');

      const card = factCardOf({ element: word });
      expect(card.title).toBe('Scribe');
      expect(card.text).toContain('and 2 more');
    },
    TEST_MS,
  );

  it(
    'opens on keyboard focus and closes with Escape',
    async () => {
      const word = await mount({ name: 'state-word-reply' });
      fireEvent.keyDown(document.body, { key: 'Tab' });
      act(() => word.focus());
      expect(screen.queryByTestId('fact-card')).not.toBeNull();

      fireEvent.keyDown(word, { key: 'Escape' });
      expect(screen.queryByTestId('fact-card')).toBeNull();
    },
    TEST_MS,
  );

  it(
    'shows the question and who asked, and opens where it was asked',
    async () => {
      const word = await mount({ name: 'state-word-question' });
      expect(word.textContent).toBe('1 question for you');

      const card = factCardOf({ element: word });
      expect(card.title).toBe('Scribe');
      expect(card.text).toContain('Should the note go to every merchant');

      await press({ word });
      await waitFor(() => expect(viewOf()?.agentId).toBe(stateWordAgentIdOf({ slug: 'scribe' })));
    },
    TEST_MS,
  );

  it(
    'opens the checks of the branch that failed, not of the first branch',
    async () => {
      const word = await mount({ name: 'state-word-checks' });
      expect(word.textContent).toBe('Checks failed');
      expect(factCardOf({ element: word }).title).toContain('checks failed');

      const mountPath = useAppStore
        .getState()
        .sessionProjectMounts[STATE_WORD_SESSION_ID]?.find(
          ({ mountId }) => mountId === STATE_WORD_FAILED_MOUNT_ID,
        )?.worktreePath;
      expect(mountPath).toEqual(expect.any(String));

      await press({ word });
      await waitFor(() =>
        expect(viewOf()?.target).toMatchObject({ kind: 'branch', mountPath, tab: 'checks' }),
      );
    },
    TEST_MS,
  );
});
