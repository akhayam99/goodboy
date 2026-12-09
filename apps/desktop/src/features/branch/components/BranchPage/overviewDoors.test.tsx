// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../test/sceneInvoke';
import { ToastProvider } from '../../../../shared/components/Toast';
import type { Session } from '@goodboy/types';
import {
  COLUMN_SESSION_ID,
  seedCentralColumn,
} from '../../../../app/components/MockScene/scenes/u26/centralColumnSeed';
import { branchPlace } from '../../../../store/slices/navigation/place';
import { BranchPage } from './index';

let useAppStore: StoryStore;

beforeAll(async () => {
  installFakeResizeObserver();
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

afterEach(cleanup);

type TabParams = {
  readonly tab: 'pr' | 'work';
};

const sessionOf = (): Session => {
  const session = useAppStore
    .getState()
    .sessions.find((candidate) => candidate.id === COLUMN_SESSION_ID);
  if (session === undefined) {
    throw new Error('The seed must hold the session');
  }
  return session;
};

const mount = async ({ tab }: TabParams): Promise<void> => {
  seedCentralColumn({ kind: 'branches' });
  const state = useAppStore.getState();
  const mountPath = (state.sessionProjectMounts[COLUMN_SESSION_ID] ?? [])[0]?.worktreePath ?? null;
  state.navigate({ to: branchPlace({ sessionId: COLUMN_SESSION_ID, mountPath, tab }) });
  render(
    <ToastProvider>
      <BranchPage session={sessionOf()} workingDir={null} />
    </ToastProvider>,
  );
  await act(async () => {
    await Promise.resolve();
  });
  await screen.findByRole('tablist', { name: 'Branch pages' });
};

describe('the branch page keeps what the Overview tile dropped', () => {
  it('holds Conversation, Changes and Runs, the tabs behind the facts of the tile', async () => {
    await mount({ tab: 'work' });

    const strip = screen.getByRole('tablist', { name: 'Branch pages' });
    const names = [...strip.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent ?? '');
    expect(names.some((text) => text.startsWith('Changes'))).toBe(true);
    expect(names.some((text) => text.startsWith('Runs'))).toBe(true);
    expect(names.some((text) => text.startsWith('Conversation'))).toBe(true);
  });

  it('draws no Start a run, terminal or browser button in the header', async () => {
    await mount({ tab: 'pr' });

    for (const name of [
      'Start a run on this branch',
      'Open a terminal here',
      'Open the browser here',
    ]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
  });
});
