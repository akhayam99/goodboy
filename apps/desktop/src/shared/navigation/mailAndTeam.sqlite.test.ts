import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { DOCK_FOCUS_PAGE, paneLeavesOf } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { sessionPlace } from '../../store/slices/navigation/place';
import { closeSlot } from '../../app/hooks/useAppShortcuts/closeSlot';
import { focusShellPanel } from '../shellFocus/focusShellPanel';
import { toggleMaximizeShellPanel } from '../shellFocus/toggleMaximizeShellPanel';
import { closeStageView } from './closeStageView';
import { openDestination } from './openDestination';
import { openStagePlace } from './openStagePlace';
import { openViewBeside } from './openViewBeside';
import { selectStageStudio } from './selectStageStudio';
import { selectColumnPlace } from './selectColumnPlace';
import { selectFocusedPlace } from './selectFocusedPlace';
import { selectStageViewIds } from './selectStageViewIds';
import { stagedKeysShownOf } from './stagedKeysShownOf';
import { clearedWorkspaceState } from '../../store/slices/workspaces/clearedWorkspaceState';
import { placedGridOf } from '../../store/slices/drawer/dockStage/placedGridOf';
import { dockGridOwner } from '../../store/slices/drawer/dockGridWrites';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });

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
  const sessions = [LEDGER, NOTIFY].map((id) =>
    buildStorySession({ id, workspaceId: HARBORLINE, goal: id }),
  );
  for (const session of sessions) {
    await insertSession(db, session);
  }
  useAppStore.setState({
    sessions,
    shellStage: {},
    shellStageNotice: {},
    undoStack: [],
    currentWorkspaceId: HARBORLINE,
    currentSessionId: LEDGER,
    openBoardWorkspaceId: null,
    shellStageFocus: null,
    shellStageStudios: {},
    shellStageMaximized: {},
    appStudio: null,
  });
  dockGridOwner.take({ workspaceId: HARBORLINE });
});

const state = () => useAppStore.getState();

const savedIds = (): ReadonlyArray<string> =>
  paneLeavesOf({ tree: state().shellStage[HARBORLINE] ?? null }).map(({ id }) => id);

const shownIds = (): ReadonlyArray<string> => selectStageViewIds({ state: state() });

const focused = () => selectFocusedPlace({ state: state() });

const THREAD = { channelId: 'C-PAYMENTS', threadTs: '1767225600.000100' };

describe('Mail and Team in one grid', () => {
  beforeEach(async () => {
    openStagePlace({ placeId: '@mail' });
    const outcome = await openViewBeside({ viewId: '@team' });
    expect(outcome.isDone).toBe(true);
  });

  it('keeps Mail as the page on top and gives the focus to Team', () => {
    expect(savedIds()).toEqual(['@mail', '@team']);
    expect(shownIds()).toEqual(['@mail', '@team']);
    expect(state().appStudio).toEqual({ kind: 'mail' });
    expect(focused()).toBe('@team');
    expect(selectColumnPlace({ state: state() })).toBe('team');
  });

  it('opens a thread in the Team cell and leaves Mail where it was', () => {
    state().navigate({ studio: { kind: 'team', thread: THREAD } });

    expect(state().appStudio).toEqual({ kind: 'mail' });
    expect(selectStageStudio({ state: state(), placeId: '@team' })).toEqual({
      kind: 'team',
      thread: THREAD,
    });
    expect(focused()).toBe('@team');
  });

  it('forgets the open thread in another workspace', () => {
    state().navigate({ studio: { kind: 'team', thread: THREAD } });

    useAppStore.setState(clearedWorkspaceState());

    expect(selectStageStudio({ state: state(), placeId: '@team' })).toEqual({ kind: 'team' });
  });

  it('comes back from Settings', () => {
    state().navigate({
      studio: { kind: 'settings', focus: { scope: 'home' } },
      mode: 'replace',
    });
    state().closeStudio();

    expect(shownIds()).toEqual(['@mail', '@team']);
  });

  it('leaves Team alone on the page when Mail closes', async () => {
    await closeStageView({ viewId: '@mail' });

    expect(savedIds()).toEqual([]);
    expect(state().appStudio?.kind).toBe('team');
  });

  it('closes the page with the focus on cmd shift W', async () => {
    closeSlot({});

    await vi.waitFor(() => expect(savedIds()).toEqual([]));
    expect(state().appStudio?.kind).toBe('mail');
  });

  it('closes Mail on cmd shift W when Mail has the focus', async () => {
    openDestination({ id: 'mail' });

    closeSlot({});

    await vi.waitFor(() => expect(savedIds()).toEqual([]));
    await vi.waitFor(() => expect(state().appStudio?.kind).toBe('team'));
  });

  it('leaves the docked Browser open when cmd shift W closes Team', async () => {
    state().openDrawer({ kind: 'browser', sessionId: null, payload: null });
    openDestination({ id: 'team' });
    focusShellPanel({ key: DOCK_FOCUS_PAGE });

    closeSlot({});

    await vi.waitFor(() => expect(savedIds()).toEqual([]));
    expect(
      state()
        .drawerGrid.columns.flat()
        .map(({ kind }) => kind),
    ).toEqual(['browser']);
  });

  it('maximizes the page with the focus, then restores it', () => {
    toggleMaximizeShellPanel({});
    expect(state().shellStageMaximized[HARBORLINE]).toBe('@team');

    toggleMaximizeShellPanel({});
    expect(state().shellStageMaximized[HARBORLINE] ?? null).toBeNull();
  });

  it('leaves the grid alone under Settings', () => {
    state().navigate({ studio: { kind: 'settings', focus: { scope: 'home' } } });

    closeSlot({});
    toggleMaximizeShellPanel({});

    expect(savedIds()).toEqual(['@mail', '@team']);
    expect(state().shellStageMaximized[HARBORLINE] ?? null).toBeNull();
  });

  it('waits while a session shows alone, and comes back with either page', () => {
    state().navigate({ to: sessionPlace({ sessionId: NOTIFY }) });
    expect(shownIds()).toEqual([]);
    expect(savedIds()).toEqual(['@mail', '@team']);

    openDestination({ id: 'team' });
    expect(shownIds()).toEqual(['@mail', '@team']);
    expect(focused()).toBe('@team');
  });
});

describe('a session alone while Mail and Team wait', () => {
  beforeEach(async () => {
    openStagePlace({ placeId: '@mail' });
    await openViewBeside({ viewId: '@team' });
    state().openDrawer({ kind: 'browser', sessionId: null, payload: null });
    await state().placeToolOnStage({
      workspaceId: HARBORLINE,
      key: 'browser',
      soloId: '@mail',
      anchorId: '@mail',
      side: 'left',
      title: 'Browser',
    });
    state().navigate({ to: sessionPlace({ sessionId: NOTIFY }) });
  });

  it('shows their tool in the dock, never nowhere', () => {
    expect(shownIds()).toEqual([]);
    expect(stagedKeysShownOf({ state: state() })).toEqual([]);
    expect(placedGridOf({ state: state() }).bottom?.keys).toEqual(['browser']);
  });

  it('takes another session beside it', async () => {
    const outcome = await openViewBeside({ viewId: LEDGER });

    expect(outcome.isDone).toBe(true);
    expect(savedIds()).toEqual([NOTIFY, LEDGER]);
  });
});

describe('Mail beside a session', () => {
  it('opens full from the sidebar when it is not in the grid', async () => {
    await openViewBeside({ viewId: NOTIFY });

    openDestination({ id: 'mail' });

    expect(shownIds()).toEqual([]);
    expect(savedIds()).toEqual([LEDGER, NOTIFY]);
  });

  it('leaves the session in use to the tools while Mail has the focus', async () => {
    await openViewBeside({ viewId: '@mail' });

    expect(focused()).toBe('@mail');
    expect(state().currentSessionId).toBe(LEDGER);
    expect(state().appStudio).toBeNull();
  });
});
