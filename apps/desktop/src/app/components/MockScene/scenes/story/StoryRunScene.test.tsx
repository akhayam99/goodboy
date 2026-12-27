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
import { STORY_LEAD, STORY_QUESTION, STORY_TASK } from './storyContent';
import { StoryRunScene } from './StoryRunScene';
import { MOUNT_READ_DEADLINE_MS } from '../../../../../shared/hooks/useMountReads';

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
  vi.useRealTimers();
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
  it('opens on the chat with the question and its recommended answer ready', async () => {
    await mount({ Scene: StoryRunScene });
    const [first] = RUN_HINTS;
    if (first === undefined || typeof first.anchor !== 'string') {
      throw new Error('no anchor for the first step');
    }
    const { anchor } = first;
    await waitFor(() => expect(document.querySelector(anchor)).not.toBeNull(), WAIT);
    const card = document.querySelector('[data-plain-question]');
    expect(card?.textContent).toContain(STORY_QUESTION.text);
    expect(document.querySelector(anchor)?.textContent).toContain(STORY_QUESTION.recommended);
    expect(document.querySelector(anchor)?.hasAttribute('disabled')).toBe(false);
  });

  it('asks at the end, under the request and the text of the Lead', async () => {
    await mount({ Scene: StoryRunScene });
    await waitFor(
      () => expect(document.querySelector('[data-plain-question]')).not.toBeNull(),
      WAIT,
    );
    const chat = document.body.textContent ?? '';
    const places = [STORY_TASK.split('\n')[0] ?? '', STORY_LEAD.asking, STORY_QUESTION.text].map(
      (text) => chat.lastIndexOf(text),
    );

    expect(places.every((place) => place >= 0)).toBe(true);
    expect(places).toEqual([...places].sort((first, second) => first - second));
  });

  it('reads its branches, also after the deadline of a read', async () => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout'],
      shouldAdvanceTime: true,
    });
    await mount({ Scene: StoryRunScene });
    await waitFor(
      () => expect(document.querySelector('[data-plain-question]')).not.toBeNull(),
      WAIT,
    );
    const { mountGithub, sessionProjectMounts } = store.getState();
    const mounts = Object.values(sessionProjectMounts).flat();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MOUNT_READ_DEADLINE_MS + 500);
    });
    expect(document.body.textContent).not.toContain("Couldn't read");
    expect(Object.keys(mountGithub)).toEqual(mounts.map((mount) => mount.mountId));
  });
});
