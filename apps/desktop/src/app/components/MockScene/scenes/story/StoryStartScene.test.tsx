// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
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
import { StoryStartScene } from './StoryStartScene';
import { STORY_CAST } from './storyCast';
import { STORY_SESSION_ID } from './storySessionId';

const OPEN_BUDGET = {
  remainingUsd: null,
  pct: 0,
  exceeded: false,
  overThreshold: false,
  spentUsd: 0,
  capUsd: null,
  thresholdPct: null,
  windowStartMs: 0,
  windowEndMs: 0,
};

const WIZARD = '[aria-label="Goodboy setup"]';
const TASK_ROW = '[role="option"][aria-label^="HBL-412 "]';
const TASK_START = '[data-demo-anchor="task-start"]';
const DRAFT_START = '[data-demo-anchor="draft-start"]:not([disabled])';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (command === 'check_provider_budget') {
      return Promise.resolve(OPEN_BUDGET);
    }
    if (command === 'worktree_remote_url') {
      return Promise.resolve(null);
    }
    return sceneInvoke({ command: String(command), args });
  });
  store.setState({ loadProjectGitStatus: async () => undefined });
});

afterEach(() => {
  demoRuns.cancelAll();
  cleanup();
  clearSceneInvoke();
});

type FindParams = {
  readonly selector: string;
};

const found = async ({ selector }: FindParams): Promise<Element> =>
  waitFor(
    () => {
      const element = document.querySelector(selector);
      if (element === null) {
        throw new Error(`no ${selector}`);
      }
      return element;
    },
    { timeout: 10000 },
  );

const mount = async (): Promise<void> => {
  render(
    <ToastProvider>
      <StoryStartScene />
    </ToastProvider>,
  );
  await act(async () => undefined);
};

describe('the start of the story', () => {
  it('opens on HBL-412 in Tasks with the setup already done', async () => {
    await mount();
    const row = await found({ selector: TASK_ROW });
    await waitFor(() => expect(row.getAttribute('aria-selected')).toBe('true'), { timeout: 10000 });
    await found({ selector: TASK_START });
    expect(document.querySelector(WIZARD)).toBeNull();
    expect(store.getState().workspaces.map((workspace) => workspace.name)).toEqual(['Harborline']);
    expect(store.getState().sessions).toEqual([]);
  }, 40000);

  it('starts HBL-412 from the pane, through the draft, up to the question of the Lead', async () => {
    await mount();
    fireEvent.click(await found({ selector: TASK_START }));
    fireEvent.click(await found({ selector: DRAFT_START }));
    await waitFor(() => expect(store.getState().currentSessionId).toBe(STORY_SESSION_ID), {
      timeout: 10000,
    });
    await waitFor(
      () =>
        expect(store.getState().transcripts[STORY_CAST.look.id]?.length ?? 0).toBeGreaterThan(0),
      { timeout: 10000 },
    );
    await waitFor(
      () => expect((store.getState().sessionOpenQuestions[STORY_SESSION_ID] ?? []).length).toBe(1),
      { timeout: 15000 },
    );
  }, 90000);
});
