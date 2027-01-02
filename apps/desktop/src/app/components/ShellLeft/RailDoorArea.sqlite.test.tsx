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
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { ObjectMenuProvider } from '../../../features/actions/components/ObjectMenuProvider';
import { ToastProvider } from '../../../shared/components/Toast';
import { openViewBeside } from '../../../shared/navigation/openViewBeside';
import { selectFocusedPlace } from '../../../shared/navigation/selectFocusedPlace';
import { selectStageViewIds } from '../../../shared/navigation/selectStageViewIds';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { StagePlaceActions } from '../MainRegion/stage/StagePlaceActions';
import { RailDoorArea } from './RailDoorArea';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: HARBORLINE, name: 'Harborline', slug: 'harborline' }),
  });
  const session = buildStorySession({ id: LEDGER, workspaceId: HARBORLINE, goal: 'ledger-core' });
  await insertSession(db, session);
  useAppStore.setState({
    sessions: [session],
    shellStage: {},
    shellStageFocus: null,
    shellStageMaximized: {},
    shellStageStudios: {},
    undoStack: [],
    currentWorkspaceId: HARBORLINE,
    currentSessionId: LEDGER,
    openBoardWorkspaceId: null,
    appStudio: null,
  });
});

afterEach(cleanup);

const state = () => useAppStore.getState();

const mount = () =>
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <RailDoorArea placeId="@mail" title="Mail">
          <button type="button">Mail door</button>
        </RailDoorArea>
        <StagePlaceActions placeId="@mail" canClose />
      </ObjectMenuProvider>
    </ToastProvider>,
  );

const door = () => screen.getByRole('button', { name: 'Mail door' });

const rowsOf = (): ReadonlyArray<string> =>
  within(screen.getByRole('menu'))
    .getAllByRole('menuitem')
    .map((row) => row.textContent?.trim() ?? '');

describe('the menu of a page in the sidebar', () => {
  it('offers Open and Open beside while a session is open', async () => {
    mount();

    fireEvent.contextMenu(door());

    await waitFor(() => expect(rowsOf()).toEqual(['Open', 'Open beside']));
  });

  it('opens with the menu key too', async () => {
    mount();

    fireEvent.keyDown(door(), { key: 'F10', shiftKey: true });

    await waitFor(() => expect(rowsOf()).toEqual(['Open', 'Open beside']));
  });

  it('opens the page full from Open, and beside the session from Open beside', async () => {
    mount();
    fireEvent.contextMenu(door());
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Open' }));
    await waitFor(() => expect(state().appStudio?.kind).toBe('mail'));
    expect(selectStageViewIds({ state: state() })).toEqual([]);

    act(() => state().closeStudio());
    fireEvent.contextMenu(door());
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Open beside' }));

    await waitFor(() => expect(selectStageViewIds({ state: state() })).toEqual([LEDGER, '@mail']));
    expect(selectFocusedPlace({ state: state() })).toBe('@mail');
  });

  it('opens no menu when nothing is open, or when the page is on screen', async () => {
    useAppStore.setState({ currentSessionId: null });
    mount();
    fireEvent.contextMenu(door());
    expect(screen.queryByRole('menu')).toBeNull();

    act(() => useAppStore.setState({ currentSessionId: LEDGER }));
    await act(async () => void (await openViewBeside({ viewId: '@mail' })));
    fireEvent.contextMenu(door());

    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('the arrange menu of a page in a cell', () => {
  it('moves the page to the side you pick and maximizes it', async () => {
    mount();
    await act(async () => void (await openViewBeside({ viewId: '@mail' })));

    fireEvent.click(screen.getByRole('button', { name: 'Arrange Mail' }));
    expect(rowsOf()).toEqual(['Move', expect.stringMatching(/^Maximize/)]);
    fireEvent.click(screen.getByRole('menuitem', { name: /^Move/ }));
    fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Left' }));
    await waitFor(() => expect(selectStageViewIds({ state: state() })).toEqual(['@mail', LEDGER]));

    fireEvent.click(screen.getByRole('button', { name: 'Arrange Mail' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /^Maximize/ }));
    await waitFor(() => expect(state().shellStageMaximized[HARBORLINE]).toBe('@mail'));
    screen.getByRole('button', { name: /^Restore the layout/ });
  });
});
