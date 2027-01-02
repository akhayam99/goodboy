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
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { SKELETON_SHOW_AFTER_MS } from '@goodboy/ui';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  stubStoryInvoke,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { sessionPlace } from '../../../store/slices/navigation/place';
import { ToastProvider } from '../../../shared/components/Toast';
import { WORKSPACE_ID, seedBoardScene } from '../MockScene/scenes/BoardScene';
import { MainRegion } from '.';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
  await Promise.all([
    import('./stage/StageSurfaces'),
    import('../KeepAliveWorkSurface'),
    import('../../../features/session/components/SessionDraftPane'),
  ]);
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({
    gh_run: { stdout: 'harborline/ledger-core\n', stderr: '', exitCode: 0 },
    worktree_status: null,
  });
  seedBoardScene();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const regionOf = ({ isDraftShown }: { readonly isDraftShown: boolean }) => (
  <ToastProvider>
    <MainRegion
      workspaceId={WORKSPACE_ID}
      currentSession={null}
      isDraftShown={isDraftShown}
      renderedIds={[]}
      activeId={null}
    />
  </ToastProvider>
);

const draftButton = () => screen.queryByRole('button', { name: /Start blank/ });

const firstSession = () => {
  const first = useAppStore.getState().sessions[0];
  if (first === undefined) {
    throw new Error('the board seed has no session');
  }
  return first;
};

describe('MainRegion', () => {
  it('shows the place skeleton while a restored session surface loads, never an empty frame', async () => {
    vi.stubGlobal('requestIdleCallback', () => 1);
    vi.stubGlobal('cancelIdleCallback', () => undefined);
    const first = firstSession();
    useAppStore.getState().navigate({ to: sessionPlace({ sessionId: first.id }) });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    const view = render(
      <ToastProvider>
        <MainRegion
          workspaceId={WORKSPACE_ID}
          currentSession={first}
          isDraftShown={false}
          renderedIds={[first.id]}
          activeId={first.id}
        />
      </ToastProvider>,
    );
    act(() => {
      vi.advanceTimersByTime(SKELETON_SHOW_AFTER_MS);
    });

    expect(screen.queryByRole('status', { name: 'Loading the session' })).not.toBeNull();
    view.unmount();
    vi.useRealTimers();
    await act(async () => undefined);
  });

  it('cancels the chunk warm-up when it leaves before the app is idle', () => {
    const cancelIdle = vi.fn();
    vi.stubGlobal('requestIdleCallback', () => 7);
    vi.stubGlobal('cancelIdleCallback', cancelIdle);

    const view = render(regionOf({ isDraftShown: false }));
    view.unmount();

    expect(cancelIdle).toHaveBeenCalledWith(7);
  });

  it('schedules the chunk warm-up after boot, then opens the draft page', async () => {
    const idleRuns: Array<() => void> = [];
    vi.stubGlobal('requestIdleCallback', (run: () => void) => idleRuns.push(run));
    vi.stubGlobal('cancelIdleCallback', () => undefined);
    const view = render(regionOf({ isDraftShown: false }));
    expect(idleRuns).toHaveLength(1);
    expect(draftButton()).toBeNull();
    await act(async () => {
      idleRuns.forEach((run) => run());
    });
    const first = useAppStore.getState().sessions[0];
    if (first === undefined) {
      throw new Error('the board seed has no session');
    }
    act(() => {
      useAppStore.getState().navigate({ to: sessionPlace({ sessionId: first.id }) });
      useAppStore.getState().openSessionDraft();
      useAppStore.getState().patchSessionDraft({
        workspaceId: WORKSPACE_ID,
        patch: { startKind: 'auto', hasChosenStart: true },
      });
      view.rerender(regionOf({ isDraftShown: true }));
    });
    await vi.waitFor(() => expect(draftButton()).not.toBeNull(), { timeout: 15_000 });
  });

  it('opens a session into the work surface', async () => {
    const first = useAppStore.getState().sessions[0];
    if (first === undefined) {
      throw new Error('the board seed has no session');
    }
    useAppStore.getState().navigate({ to: sessionPlace({ sessionId: first.id }) });
    render(
      <ToastProvider>
        <MainRegion
          workspaceId={WORKSPACE_ID}
          currentSession={first}
          isDraftShown={false}
          renderedIds={[first.id]}
          activeId={first.id}
        />
      </ToastProvider>,
    );
    await vi.waitFor(() => screen.getByTestId('pane-toggle-ask'), {
      timeout: 15_000,
    });
  }, 30_000);
});
