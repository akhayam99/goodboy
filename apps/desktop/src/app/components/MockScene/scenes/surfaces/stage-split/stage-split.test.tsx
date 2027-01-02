// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { paneLeavesOf } from '@goodboy/ui';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { MOCK_SCENES } from '../../../registry';
import { SESSION } from '../../activityRunSeed';
import { STAGE_SPLIT_SCENES } from './stage-split';

type SceneName = keyof typeof STAGE_SPLIT_SCENES;

const NAMES = Object.keys(STAGE_SPLIT_SCENES).filter(
  (name): name is SceneName => name in STAGE_SPLIT_SCENES,
);

const CELLS: Readonly<Record<string, number>> = {
  'stage-split-side': 2,
  'stage-split-stacked': 2,
  'stage-split-three': 3,
  'stage-split-drag': 2,
  'stage-split-center': 2,
  'stage-split-no-room': 2,
  'stage-split-narrow': 2,
  'stage-split-terminal-between': 2,
  'stage-split-cell-foot': 2,
  'stage-split-close': 0,
  'stage-drag-make-room-dark': 2,
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

const mount = async (name: SceneName): Promise<void> => {
  const Scene = STAGE_SPLIT_SCENES[name];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await screen.findAllByRole('region');
};

describe('the stage scenes', () => {
  it('registers every scene, dark and light, with the mock scene registry', () => {
    for (const name of NAMES) {
      expect(MOCK_SCENES[name], name).toBeDefined();
    }
    expect(NAMES).toHaveLength(Object.keys(CELLS).length * 2 - 1);
  });

  it.each(NAMES)('%s seeds its cells and draws them', async (name) => {
    await mount(name);
    const count = CELLS[name.replace(/-light$/, '')] ?? 0;
    const tree = useAppStore.getState().shellStage[SESSION.workspaceId] ?? null;

    expect(tree === null ? 0 : paneLeavesOf({ tree }).length).toBe(count);
    await waitFor(() => expect(document.querySelectorAll('[data-pane-cell]')).toHaveLength(count));
    expect(screen.queryByText('Something went wrong')).toBeNull();
  });

  it('draws the preview of a drop on the right edge, and a refusal for the middle', async () => {
    await mount('stage-split-drag');
    await waitFor(() => expect(document.querySelector('[data-pane-drop]')).not.toBeNull());
    cleanup();
    await mount('stage-split-center');
    await waitFor(() =>
      expect(document.querySelector('[data-drop-chip]')?.children).toHaveLength(2),
    );
    expect(document.querySelector('[data-drop-mark="landing"]')).toBeNull();
  });

  it('says why there is no room, and offers Undo after a close', async () => {
    await mount('stage-split-no-room');
    expect(useAppStore.getState().shellStageNotice[SESSION.workspaceId]).not.toBeNull();
    cleanup();
    await mount('stage-split-close');
    expect(useAppStore.getState().undoStack).toHaveLength(1);
  });
});
