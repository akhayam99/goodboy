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
import { insertWorkspace } from '@goodboy/db';
import {
  buildStoryWorkspace,
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import type { StagePlaceId } from '../../../store/slices/shellStage/stagePlaceIds';
import { sessionPlace } from '../../../store/slices/navigation/place';
import { useActionEnv } from '../../../features/actions/useActionEnv';
import { useObjectActions } from '../../../features/actions/useObjectActions';
import { focusStageSession } from '../../../shared/navigation/focusStageSession';
import { openDestination } from '../../../shared/navigation/openDestination';
import { openStagePlace } from '../../../shared/navigation/openStagePlace';
import { openViewBeside } from '../../../shared/navigation/openViewBeside';
import { selectFocusedPlace } from '../../../shared/navigation/selectFocusedPlace';
import { WORKSPACE_ID, seedBoardScene } from '../../components/MockScene/scenes/BoardScene';
import { useStageMaximizeReset } from '.';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' }),
  });
  stubStoryInvoke({ gh_run: { stdout: '', stderr: '', exitCode: 0 }, worktree_status: null });
  seedBoardScene();
});

afterEach(() => {
  cleanup();
});

const maximizedNow = () => useAppStore.getState().shellStageMaximized[WORKSPACE_ID] ?? null;

type BesideParams = {
  readonly viewId: StagePlaceId;
};

const openBeside = async ({ viewId }: BesideParams): Promise<void> => {
  await act(async () => {
    expect((await openViewBeside({ viewId })).isDone).toBe(true);
  });
};

describe('useStageMaximizeReset', () => {
  it('clears the maximized flag when the focus moves, and keeps it gone on return', () => {
    const [a, b] = useAppStore.getState().sessions.map((session) => session.id);
    if (a === undefined || b === undefined) {
      throw new Error('the board seed needs two sessions');
    }
    act(() => {
      useAppStore.getState().navigate({ to: sessionPlace({ sessionId: a }) });
      useAppStore.getState().setStageMaximized({ workspaceId: WORKSPACE_ID, viewId: a });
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

  it('gives the page back when a click on Mail follows a maximized session', async () => {
    const session = useAppStore.getState().sessions[0];
    if (session === undefined) {
      throw new Error('the board seed needs a session');
    }
    act(() => useAppStore.getState().navigate({ to: sessionPlace({ sessionId: session.id }) }));
    await openBeside({ viewId: '@mail' });
    renderHook(() => useStageMaximizeReset());
    act(() => {
      focusStageSession({ sessionId: session.id });
      useAppStore.getState().setStageMaximized({ workspaceId: WORKSPACE_ID, viewId: session.id });
    });
    expect(maximizedNow()).toBe(session.id);

    act(() => openDestination({ id: 'mail' }));

    expect(maximizedNow()).toBeNull();
  });

  it('gives the page back between two pages with no session open', async () => {
    act(() => openStagePlace({ placeId: '@mail' }));
    await openBeside({ viewId: '@team' });
    renderHook(() => useStageMaximizeReset());
    act(() =>
      useAppStore.getState().setStageMaximized({ workspaceId: WORKSPACE_ID, viewId: '@team' }),
    );
    expect(maximizedNow()).toBe('@team');

    act(() => openDestination({ id: 'mail' }));

    expect(maximizedNow()).toBeNull();
  });

  it('keeps a session maximized from the palette while Mail had the focus', async () => {
    const session = useAppStore.getState().sessions[0];
    if (session === undefined) {
      throw new Error('the board seed needs a session');
    }
    act(() => useAppStore.getState().navigate({ to: sessionPlace({ sessionId: session.id }) }));
    await openBeside({ viewId: '@mail' });
    const { result } = renderHook(() => {
      useStageMaximizeReset();
      return useObjectActions({
        target: { kind: 'session', sessionId: session.id },
        env: useActionEnv({ origin: 'palette' }),
      });
    });

    await act(async () => {
      await result.current.run({ actionId: 'session.maximize' });
    });

    expect(maximizedNow()).toBe(session.id);
    expect(selectFocusedPlace({ state: useAppStore.getState() })).toBeNull();
  });
});
