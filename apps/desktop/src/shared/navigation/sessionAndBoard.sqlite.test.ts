import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { paneLeavesOf } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { selectIsGridShown } from './selectIsGridShown';
import { BOARD_PLACE, sessionPlace } from '../../store/slices/navigation/place';
import { closeSessionCell } from './closeSessionCell';
import { closeStageView } from './closeStageView';
import { openDestination } from './openDestination';
import { openViewBeside } from './openViewBeside';
import { selectColumnPlace } from './selectColumnPlace';
import { selectFocusedPlace } from './selectFocusedPlace';
import { selectStageViewIds } from './selectStageViewIds';
import { clearedWorkspaceState } from '../../store/slices/workspaces/clearedWorkspaceState';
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
    appStudio: null,
  });
  dockGridOwner.take({ workspaceId: HARBORLINE });
});

const state = () => useAppStore.getState();

const savedIds = (): ReadonlyArray<string> =>
  paneLeavesOf({ tree: state().shellStage[HARBORLINE] ?? null }).map(({ id }) => id);

const shownIds = (): ReadonlyArray<string> => selectStageViewIds({ state: state() });

const focused = () => selectFocusedPlace({ state: state() });

describe('the Board beside a session', () => {
  beforeEach(async () => {
    const outcome = await openViewBeside({ viewId: '@board' });
    expect(outcome.isDone).toBe(true);
  });

  it('opens to the right, takes the focus and leaves the session in use', () => {
    expect(savedIds()).toEqual([LEDGER, '@board']);
    expect(focused()).toBe('@board');
    expect(state().currentSessionId).toBe(LEDGER);
    expect(selectColumnPlace({ state: state() })).toBe('board');
  });

  it('gives the focus back to the session when you open it', () => {
    state().navigate({ to: sessionPlace({ sessionId: LEDGER }) });

    expect(focused()).toBeNull();
    expect(shownIds()).toEqual([LEDGER, '@board']);
    expect(selectColumnPlace({ state: state() })).toBeNull();
  });

  it('takes the focus from the sidebar without leaving the grid', () => {
    state().navigate({ to: sessionPlace({ sessionId: LEDGER }) });

    openDestination({ id: 'board' });

    expect(focused()).toBe('@board');
    expect(state().currentSessionId).toBe(LEDGER);
  });

  it('comes back to the same grid from Home', () => {
    openDestination({ id: 'home' });
    expect(selectIsGridShown({ state: state() })).toBe(false);

    openDestination({ id: 'board' });

    expect(shownIds()).toEqual([LEDGER, '@board']);
    expect(focused()).toBe('@board');
  });

  it('is never opened twice', async () => {
    state().navigate({ to: sessionPlace({ sessionId: LEDGER }) });

    await openViewBeside({ viewId: '@board', side: 'left' });

    expect(savedIds()).toEqual(['@board', LEDGER]);
  });

  it('stays alone when the session closes, and undo brings the session back', async () => {
    closeSessionCell({ sessionId: LEDGER });
    await vi.waitFor(() => expect(savedIds()).toEqual([]));

    expect(state().currentSessionId).toBeNull();
    expect(state().openBoardWorkspaceId).toBe(HARBORLINE);

    expect(await state().undoLastOperation()).toBe(true);
    expect(shownIds()).toEqual([LEDGER, '@board']);
  });

  it('closes and leaves the session where it was', async () => {
    await closeStageView({ viewId: '@board' });

    expect(savedIds()).toEqual([]);
    expect(state().currentSessionId).toBe(LEDGER);
    expect(focused()).toBeNull();
  });

  it('survives the archive of its session', async () => {
    await state().reconcileShellStage({ workspaceId: HARBORLINE, liveIds: [NOTIFY] });

    expect(savedIds()).toEqual([]);
  });

  it('comes back after a reload', async () => {
    useAppStore.setState({ shellStage: {}, shellStageFocus: null });

    await state().loadShellStage({ workspaceId: HARBORLINE });

    expect(savedIds()).toEqual([LEDGER, '@board']);
  });
});

describe('another workspace', () => {
  it('starts with no page in focus', async () => {
    await openViewBeside({ viewId: '@board' });

    useAppStore.setState(clearedWorkspaceState());

    expect(state().shellStageFocus).toBeNull();
  });
});

describe('the Board alone', () => {
  it('opens full over two sessions, and their grid waits', async () => {
    await openViewBeside({ viewId: NOTIFY });

    openDestination({ id: 'board' });

    expect(shownIds()).toEqual([]);
    expect(savedIds()).toEqual([LEDGER, NOTIFY]);

    state().navigate({ to: sessionPlace({ sessionId: LEDGER }) });
    expect(shownIds()).toEqual([LEDGER, NOTIFY]);
  });

  it('takes a session beside it', async () => {
    state().navigate({ to: BOARD_PLACE });

    await openViewBeside({ viewId: NOTIFY });

    expect(savedIds()).toEqual(['@board', NOTIFY]);
    expect(state().currentSessionId).toBe(NOTIFY);
  });
});
