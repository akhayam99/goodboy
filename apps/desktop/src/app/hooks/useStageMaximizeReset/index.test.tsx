// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { sessionPlace } from '../../../store/slices/navigation/place';
import { WORKSPACE_ID, seedBoardScene } from '../../components/MockScene/scenes/BoardScene';
import { useStageMaximizeReset } from '.';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({ gh_run: { stdout: '', stderr: '', exitCode: 0 }, worktree_status: null });
  seedBoardScene();
});

afterEach(() => {
  cleanup();
});

const maximizedNow = () => useAppStore.getState().shellStageMaximized[WORKSPACE_ID] ?? null;

describe('useStageMaximizeReset', () => {
  it('clears the maximized flag when the focus moves, and keeps it gone on return', () => {
    const [a, b] = useAppStore.getState().sessions.map((session) => session.id);
    if (a === undefined || b === undefined) {
      throw new Error('the board seed needs two sessions');
    }
    act(() => {
      useAppStore.getState().navigate({ to: sessionPlace({ sessionId: a }) });
      useAppStore.getState().setStageMaximized({ workspaceId: WORKSPACE_ID, sessionId: a });
    });
    renderHook(() => useStageMaximizeReset());
    expect(maximizedNow()).toBe(a);

    act(() => {
      useAppStore.getState().navigate({ to: sessionPlace({ sessionId: b }) });
    });
    expect(maximizedNow()).toBeNull();

    act(() => {
      useAppStore.getState().navigate({ to: sessionPlace({ sessionId: a }) });
    });
    expect(maximizedNow()).toBeNull();
  });
});
