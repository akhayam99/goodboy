// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { demoRuns } from '../../demo/director/demoRunRegistry';
import { RUN_HINTS } from '../../demo/hints/runHints';
import { STORY_QUESTION } from './storyContent';
import { StoryRunScene } from './StoryRunScene';

const WAIT = { timeout: 15_000 };

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  store.setState({ loadProjectGitStatus: async () => undefined });
});

afterEach(() => {
  demoRuns.cancelAll();
  cleanup();
  clearSceneInvoke();
});

type SceneParams = {
  readonly Scene: () => React.JSX.Element | null;
};

const mount = async ({ Scene }: SceneParams): Promise<void> => {
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => undefined);
};

describe('the story run scene as the guide sees it', () => {
  it('opens on the chat with the question, its recommended answer and Answer ready', async () => {
    await mount({ Scene: StoryRunScene });
    const [first] = RUN_HINTS;
    if (first === undefined || typeof first.anchor !== 'string') {
      throw new Error('no anchor for the first step');
    }
    const { anchor } = first;
    await waitFor(() => expect(document.querySelector(anchor)).not.toBeNull(), WAIT);
    const card = document.querySelector('[data-decision]');
    expect(card?.textContent).toContain(STORY_QUESTION.text);
    expect(document.querySelector(anchor)?.textContent).toContain('Answer');
    expect(document.querySelector(anchor)?.hasAttribute('disabled')).toBe(false);
  });
});
