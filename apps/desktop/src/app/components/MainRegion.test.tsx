// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { sessionPlace } from '../../store/slices/navigation/place';
import { ToastProvider } from '../../shared/components/Toast';
import { WORKSPACE_ID, seedBoardScene } from './MockScene/scenes/BoardScene';
import { MainRegion } from './MainRegion';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  seedBoardScene();
});

afterEach(() => {
  cleanup();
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

describe('MainRegion', () => {
  it('schedules the chunk warm-up after boot, then opens the draft page', async () => {
    const idleRuns: Array<() => void> = [];
    vi.stubGlobal('requestIdleCallback', (run: () => void) => idleRuns.push(run));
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
    await vi.waitFor(() => expect(screen.getByTestId('pane-toggle-ask')).toBeDefined(), {
      timeout: 15_000,
    });
  }, 30_000);
});
