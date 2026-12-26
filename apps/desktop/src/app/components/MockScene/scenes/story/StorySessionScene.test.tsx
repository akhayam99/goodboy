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
import { DIRECTION_HINTS } from '../../demo/hints/directionHints';
import { reviewPlanAnchorOf } from '../../demo/hints/reviewPlanAnchorOf';
import { MOUNT_READ_DEADLINE_MS } from '../../../../../shared/hooks/useMountReads';
import { StoryDirectionScene } from './StoryDirectionScene';
import { StoryPlanScene } from './StoryPlanScene';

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
  readonly Scene: () => React.JSX.Element;
};

const mount = async ({ Scene }: SceneParams): Promise<void> => {
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => undefined);
};

type HintParams = {
  readonly id: string;
};

const selectorOf = ({ id }: HintParams): string => {
  const hint = DIRECTION_HINTS.find((entry) => entry.id === id);
  if (hint === undefined || typeof hint.anchor !== 'string') {
    throw new Error(`no string anchor for ${id}`);
  }
  return hint.anchor;
};

describe('the story direction scene as the hints see it', () => {
  it('holds the question tile with its recommended option and its Answer button', async () => {
    await mount({ Scene: StoryDirectionScene });
    await waitFor(
      () => expect(document.querySelector(selectorOf({ id: 'story-answer' }))).not.toBeNull(),
      WAIT,
    );
    expect(
      document.querySelector('[data-needs-you-rows] [data-needs-you-question]'),
    ).not.toBeNull();
  });
});

describe('the branches of the story', () => {
  it.each([
    ['direction', StoryDirectionScene],
    ['plan', StoryPlanScene],
  ])('are read in the %s scene, also after the deadline of a read', async (_name, Scene) => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout'],
      shouldAdvanceTime: true,
    });
    await mount({ Scene });
    await waitFor(
      () => expect(document.querySelector('[data-needs-you-rows]')).not.toBeNull(),
      WAIT,
    );
    const { mountGithub, sessionProjectMounts } = store.getState();
    const mounts = Object.values(sessionProjectMounts).flat();
    expect(mounts).toHaveLength(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MOUNT_READ_DEADLINE_MS + 500);
    });
    expect(document.body.textContent).not.toContain("Couldn't read");
    expect(Object.keys(mountGithub)).toEqual(mounts.map((mount) => mount.mountId));
  });
});

describe('the story plan scene as the hints see it', () => {
  it('holds a Review plan main verb inside Needs you', async () => {
    await mount({ Scene: StoryPlanScene });
    await waitFor(() => expect(reviewPlanAnchorOf({ root: document })).not.toBeNull(), WAIT);
    const verb = document.querySelector('[data-needs-you-rows] [data-move-verb]');
    expect(verb?.textContent?.trim()).toBe('Review plan');
  });
});
