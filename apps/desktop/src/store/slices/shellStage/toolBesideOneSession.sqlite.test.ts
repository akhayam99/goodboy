import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { paneLeavesOf, paneToolsOf, type PaneSide } from '@goodboy/ui';
import { PANE_ROOT_ID } from '@goodboy/ui/pane-grid';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { selectIsGridShown } from '../../../shared/navigation/selectIsGridShown';
import { selectStageViewTree } from '../../../shared/navigation/selectStageViewTree';
import { dockGridOwner } from '../drawer/dockGridWrites';
import { shellPanelsOf } from '../drawer/shellPanelsOf';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  type StoryStore,
} from '../../storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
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
  });
  dockGridOwner.take({ workspaceId: HARBORLINE });
  useAppStore.getState().openDrawer({ kind: 'browser', sessionId: null, payload: null });
});

type PlaceParams = {
  readonly side: PaneSide;
};

const place = ({ side }: PlaceParams) =>
  useAppStore.getState().placeToolOnStage({
    workspaceId: HARBORLINE,
    key: 'browser',
    soloId: LEDGER,
    anchorId: PANE_ROOT_ID,
    side,
    title: 'Browser',
  });

const tree = () => useAppStore.getState().shellStage[HARBORLINE] ?? null;

const stagedKeys = (): ReadonlyArray<string> => useAppStore.getState().drawerGrid.stage?.keys ?? [];

const saved = async (): Promise<unknown> => {
  const rows = await storySqlite().select<{ value: string }>(
    'SELECT value FROM workspace_values WHERE workspace_id = ? AND key = ?',
    [HARBORLINE, 'shell.stage'],
  );
  return JSON.parse(rows[0]?.value ?? 'null');
};

const shownIds = (): ReadonlyArray<string> =>
  paneLeavesOf({ tree: selectStageViewTree({ state: useAppStore.getState() }) }).map(
    (leaf) => leaf.id,
  );

describe('a tool beside the only session', () => {
  it.each([
    { side: 'left', axis: 'row' },
    { side: 'top', axis: 'column' },
  ] as const)('goes to the $side of the page and is saved there', async ({ side, axis }) => {
    const outcome = await place({ side });

    expect(outcome).toEqual({ isDone: true, sentence: null });
    expect(await saved()).toMatchObject({
      v: 2,
      tree: { axis, children: [{ key: 'browser' }, { id: LEDGER }] },
    });
    expect(stagedKeys()).toEqual(['browser']);
    expect(selectIsGridShown({ state: useAppStore.getState() })).toBe(true);
  });

  it('comes back after a reload', async () => {
    await place({ side: 'left' });
    useAppStore.setState({ shellStage: {} });

    await useAppStore.getState().loadShellStage({ workspaceId: HARBORLINE });

    expect(paneToolsOf({ tree: tree() }).map((tool) => tool.key)).toEqual(['browser']);
    expect(stagedKeys()).toEqual(['browser']);
  });

  it('stays where it is when another session opens, and adds no undo', async () => {
    await place({ side: 'left' });
    const undos = useAppStore.getState().undoStack.length;
    useAppStore.setState({ currentSessionId: NOTIFY });

    expect(shownIds()).toEqual([NOTIFY]);

    await useAppStore.getState().showViewOnStage({
      workspaceId: HARBORLINE,
      targetId: LEDGER,
      viewId: NOTIFY,
      title: '',
    });
    expect(paneLeavesOf({ tree: tree() }).map((leaf) => leaf.id)).toEqual([NOTIFY]);
    expect(stagedKeys()).toEqual(['browser']);
    expect(useAppStore.getState().undoStack).toHaveLength(undos);
  });

  it('keeps its side when the session is archived, for the next one you open', async () => {
    await place({ side: 'left' });
    useAppStore.setState({ currentSessionId: null });

    await useAppStore
      .getState()
      .reconcileShellStage({ workspaceId: HARBORLINE, liveIds: [NOTIFY] });
    useAppStore.setState({ currentSessionId: NOTIFY });

    expect(shownIds()).toEqual([NOTIFY]);
    expect(paneToolsOf({ tree: tree() }).map((tool) => tool.key)).toEqual(['browser']);
    expect(useAppStore.getState().shellStageNotice[HARBORLINE] ?? null).toBeNull();
  });

  it('sits under a page that has no grid, and returns with the session', async () => {
    await place({ side: 'left' });
    const keysUnder = (): ReadonlyArray<string> =>
      shellPanelsOf({ state: useAppStore.getState() }).bottom.map((panel) => panel.kind);

    expect(keysUnder()).toEqual([]);
    useAppStore.setState({ currentSessionId: null });
    expect(keysUnder()).toEqual(['browser']);
    useAppStore.setState({ currentSessionId: LEDGER });
    expect(keysUnder()).toEqual([]);
    expect(stagedKeys()).toEqual(['browser']);
  });

  it('leaves the page to the session when it closes', async () => {
    await place({ side: 'left' });

    const entry = useAppStore
      .getState()
      .drawerGrid.columns.flat()
      .find((panel) => panel.kind === 'browser');
    if (entry === undefined) {
      throw new Error('the browser is open');
    }
    useAppStore.getState().closeDrawerEntry({ entry });

    expect(selectIsGridShown({ state: useAppStore.getState() })).toBe(false);
  });

  it('stays on its side when Mail is the page', async () => {
    await place({ side: 'left' });
    useAppStore.setState({ appStudio: { kind: 'mail' } });

    expect(shownIds()).toEqual(['@mail']);
    expect(selectIsGridShown({ state: useAppStore.getState() })).toBe(true);
  });

  it('goes under the page though the keyboard leaves it while the layout is being saved', async () => {
    await place({ side: 'top' });
    const moving = useAppStore.getState().returnToolFromStage({
      workspaceId: HARBORLINE,
      key: 'browser',
      title: 'Browser',
      target: { at: 'bottom', index: 0 },
    });
    useAppStore.getState().focusDrawerPanel({ target: { at: 'page' } });

    expect(await moving).toEqual({ isDone: true, sentence: null });
    expect(tree()).toBeNull();
    expect(useAppStore.getState().drawerGrid.bottom?.keys).toEqual(['browser']);

    useAppStore.getState().focusDrawerPanel({ target: { at: 'page' } });
    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    expect(stagedKeys()).toEqual(['browser']);
  });

  it('goes back to the dock on a reset, and one undo brings the grid back', async () => {
    await place({ side: 'top' });

    expect(await useAppStore.getState().resetDockGrid({ workspaceId: HARBORLINE })).toBe(true);
    expect(tree()).toBeNull();
    expect(stagedKeys()).toEqual([]);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    expect(paneToolsOf({ tree: tree() }).map((tool) => tool.key)).toEqual(['browser']);
    expect(stagedKeys()).toEqual(['browser']);
  });
});

describe('a grid of sessions', () => {
  it('is reset to one page, and undo brings the sessions back', async () => {
    await useAppStore.getState().openBesideOnStage({
      workspaceId: HARBORLINE,
      anchorId: LEDGER,
      viewId: NOTIFY,
      side: 'right',
      title: 'Notify relay',
    });

    expect(await useAppStore.getState().resetDockGrid({ workspaceId: HARBORLINE })).toBe(true);
    expect(tree()).toBeNull();

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    expect(paneLeavesOf({ tree: tree() }).map((leaf) => leaf.id)).toEqual([LEDGER, NOTIFY]);
  });

  it('takes no room once it is closed, and Undo of the next change keeps its place', async () => {
    await place({ side: 'left' });
    const [panel] = useAppStore.getState().drawerGrid.columns.flat();
    if (panel === undefined) {
      throw new Error('the browser is open');
    }
    useAppStore.getState().closeDrawerEntry({ entry: panel });
    expect(stagedKeys()).toEqual([]);

    const outcome = await useAppStore.getState().openBesideOnStage({
      workspaceId: HARBORLINE,
      anchorId: LEDGER,
      viewId: NOTIFY,
      side: 'right',
      title: 'Notify relay',
      room: { width: 1040, height: 724 },
    });

    expect(outcome).toEqual({ isDone: true, sentence: null });
    expect(paneToolsOf({ tree: tree() })).toEqual([]);

    await useAppStore.getState().undoLastOperation();
    expect(paneToolsOf({ tree: tree() }).map((tool) => tool.key)).toEqual(['browser']);
  });

  it('saves a new width while a closed tool is still remembered', async () => {
    await place({ side: 'left' });
    await useAppStore.getState().openBesideOnStage({
      workspaceId: HARBORLINE,
      anchorId: LEDGER,
      viewId: NOTIFY,
      side: 'right',
      title: '',
    });
    const [panel] = useAppStore.getState().drawerGrid.columns.flat();
    if (panel === undefined) {
      throw new Error('the browser is open');
    }
    useAppStore.getState().closeDrawerEntry({ entry: panel });

    await useAppStore
      .getState()
      .resizeStage({ workspaceId: HARBORLINE, path: [], weights: [0.3, 0.7] });

    const shown = selectStageViewTree({ state: useAppStore.getState() });
    expect(
      shown?.kind === 'split' ? shown.weights.map((weight) => Math.round(weight * 10)) : null,
    ).toEqual([3, 7]);
  });

  it('keeps its side when another tool moves while the Board is open', async () => {
    await place({ side: 'left' });
    useAppStore.getState().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
    useAppStore.setState({ currentSessionId: null, openBoardWorkspaceId: HARBORLINE });

    const isMoved = await useAppStore.getState().moveDockPanel({
      workspaceId: HARBORLINE,
      kind: 'monitoring',
      target: { at: 'bottom', index: 0 },
    });
    useAppStore.setState({ currentSessionId: LEDGER, openBoardWorkspaceId: null });

    expect(isMoved).toBe(true);
    expect(stagedKeys()).toEqual(['browser']);
    expect(useAppStore.getState().drawerGrid.bottom?.keys).toEqual(['monitoring']);
  });

  it('opens a session beside after the tool closed and its session was archived', async () => {
    await place({ side: 'left' });
    const [panel] = useAppStore.getState().drawerGrid.columns.flat();
    if (panel === undefined) {
      throw new Error('the browser is open');
    }
    useAppStore.getState().closeDrawerEntry({ entry: panel });
    useAppStore.setState({ currentSessionId: NOTIFY });

    const outcome = await useAppStore.getState().openBesideOnStage({
      workspaceId: HARBORLINE,
      anchorId: NOTIFY,
      viewId: LEDGER,
      side: 'right',
      title: '',
    });

    expect(outcome.isDone).toBe(true);
  });
});
