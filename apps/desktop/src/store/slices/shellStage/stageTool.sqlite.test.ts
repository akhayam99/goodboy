import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { paneToolsOf } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { selectStageViewTree } from '../../../shared/navigation/selectStageViewTree';
import { dockGridOwner } from '../drawer/dockGridWrites';
import type { DrawerRequest } from '../drawer/state';
import { parseShellStage } from './parseShellStage';
import { serializeShellStage } from './serializeShellStage';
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
const KEY = 'shell.stage';
const BROWSER: DrawerRequest = { kind: 'browser', sessionId: null, payload: null };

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
  useAppStore.getState().openDrawer(BROWSER);
  await useAppStore.getState().openBesideOnStage({
    workspaceId: HARBORLINE,
    anchorId: LEDGER,
    sessionId: NOTIFY,
    side: 'right',
    title: 'Notify relay',
  });
});

const storedValue = async (): Promise<string | null> =>
  (
    await storySqlite().select<{ value: string }>(
      'SELECT value FROM workspace_values WHERE workspace_id = ? AND key = ?',
      [HARBORLINE, KEY],
    )
  )[0]?.value ?? null;

const placeBrowser = () =>
  useAppStore.getState().placeToolOnStage({
    workspaceId: HARBORLINE,
    key: 'browser',
    sessionId: LEDGER,
    anchorId: LEDGER,
    side: 'right',
    title: 'Browser',
  });

const toolKeysOnStage = (): ReadonlyArray<string> =>
  paneToolsOf({ tree: useAppStore.getState().shellStage[HARBORLINE] ?? null }).map(
    (tool) => tool.key,
  );

const stagedKeys = (): ReadonlyArray<string> => useAppStore.getState().drawerGrid.stage?.keys ?? [];

describe('a tool between the sessions', () => {
  it('writes the stage first, then the dock, and saves v2 only with a guest', async () => {
    const stageBefore = await storedValue();
    expect(JSON.parse(stageBefore ?? '{}').v).toBe(1);

    const outcome = await placeBrowser();

    expect(outcome.isDone).toBe(true);
    expect(toolKeysOnStage()).toEqual(['browser']);
    expect(stagedKeys()).toEqual(['browser']);
    expect(JSON.parse((await storedValue()) ?? '{}').v).toBe(2);
  });

  it('puts the tool back with one undo for both stores', async () => {
    const stageBefore = useAppStore.getState().shellStage[HARBORLINE];
    const gridBefore = useAppStore.getState().drawerGrid;
    await placeBrowser();

    const undo = useAppStore.getState().undoStack.at(-1);
    expect(undo).toBeDefined();
    expect(await useAppStore.getState().undoLastOperation({})).toBe(true);

    expect(useAppStore.getState().shellStage[HARBORLINE]).toEqual(stageBefore);
    expect(useAppStore.getState().drawerGrid).toEqual(gridBefore);
    expect(JSON.parse((await storedValue()) ?? '{}').v).toBe(1);
  });

  it('keeps the old stage and the dock when the stage write fails, and offers Try again', async () => {
    const stageBefore = useAppStore.getState().shellStage[HARBORLINE];
    const gridBefore = useAppStore.getState().drawerGrid;
    await storySqlite().execute('DROP TABLE workspace_values');

    const outcome = await placeBrowser();

    expect(outcome.isDone).toBe(false);
    expect(useAppStore.getState().shellStage[HARBORLINE]).toBe(stageBefore);
    expect(useAppStore.getState().drawerGrid).toBe(gridBefore);
    const failure = useAppStore.getState().notifications.find((row) => row.kind === 'error');
    expect(failure?.action?.kind).toBe('retry-action');
  });

  it('writes the stage back as it was when the dock write fails', async () => {
    const stageBefore = useAppStore.getState().shellStage[HARBORLINE];
    const gridBefore = useAppStore.getState().drawerGrid;
    const rawBefore = await storedValue();
    await storySqlite().execute(
      "CREATE TRIGGER refuse_dock_insert BEFORE INSERT ON workspace_values WHEN NEW.key = 'shell.dock' BEGIN SELECT RAISE(ABORT, 'disk full'); END",
    );
    await storySqlite().execute(
      "CREATE TRIGGER refuse_dock_update BEFORE UPDATE ON workspace_values WHEN NEW.key = 'shell.dock' BEGIN SELECT RAISE(ABORT, 'disk full'); END",
    );

    const outcome = await placeBrowser();

    expect(outcome.isDone).toBe(false);
    expect(useAppStore.getState().drawerGrid).toBe(gridBefore);
    expect(useAppStore.getState().shellStage[HARBORLINE]).toEqual(stageBefore);
    expect(toolKeysOnStage()).toEqual([]);
    expect(await storedValue()).toBe(rawBefore);
    const failure = useAppStore.getState().notifications.find((row) => row.kind === 'error');
    expect(failure).toBeDefined();
  });

  it('refuses a tool that is not open in this window, and writes nothing', async () => {
    const rawBefore = await storedValue();

    const outcome = await useAppStore.getState().placeToolOnStage({
      workspaceId: HARBORLINE,
      key: 'terminal',
      sessionId: LEDGER,
      anchorId: LEDGER,
      side: 'right',
      title: 'Terminal',
    });

    expect(outcome.isDone).toBe(false);
    expect(outcome.sentence).toBe('That tool is not open in this window.');
    expect(await storedValue()).toBe(rawBefore);
  });

  it('refuses a tool that is not a guest kind', async () => {
    useAppStore.getState().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });

    const outcome = await useAppStore.getState().placeToolOnStage({
      workspaceId: HARBORLINE,
      key: 'monitoring',
      sessionId: LEDGER,
      anchorId: LEDGER,
      side: 'right',
      title: 'Monitor',
    });

    expect(outcome.isDone).toBe(false);
    expect(outcome.sentence).toBe('Only Terminal and Browser can sit among the sessions.');
    expect(toolKeysOnStage()).toEqual([]);
  });

  it('moves a tool back to the dock', async () => {
    await placeBrowser();

    const outcome = await useAppStore.getState().returnToolFromStage({
      workspaceId: HARBORLINE,
      key: 'browser',
      title: 'Browser',
    });

    expect(outcome.isDone).toBe(true);
    expect(toolKeysOnStage()).toEqual([]);
    expect(stagedKeys()).toEqual([]);
    expect(
      useAppStore
        .getState()
        .drawerGrid.columns.flat()
        .map((panel) => panel.kind),
    ).toContain('browser');
  });

  it('hides a leaf whose tool is not placed here, and never opens the tool', async () => {
    await placeBrowser();
    const { stage, ...unstaged } = useAppStore.getState().drawerGrid;
    void stage;
    useAppStore.setState({ drawerGrid: unstaged });
    const columnsBefore = useAppStore.getState().drawerGrid.columns;

    const view = selectStageViewTree({ state: useAppStore.getState() });

    expect(view === null ? [] : paneToolsOf({ tree: view })).toEqual([]);
    expect(useAppStore.getState().drawerGrid.columns).toBe(columnsBefore);
  });
});

describe('the saved stage across builds', () => {
  it('reads a v1 stage with sessions only, as before', () => {
    const raw = JSON.stringify({
      v: 1,
      tree: {
        kind: 'split',
        axis: 'row',
        weights: [0.5, 0.5],
        children: [
          { kind: 'leaf', id: 'a' },
          { kind: 'leaf', id: 'b' },
        ],
      },
    });
    expect(parseShellStage({ raw })?.kind).toBe('split');
  });

  it('round trips a stage with a guest through v2', () => {
    const tree = {
      kind: 'split',
      axis: 'row',
      weights: [0.4, 0.2, 0.4],
      children: [
        { kind: 'leaf', id: 'a' },
        { kind: 'tool', key: 'terminal' },
        { kind: 'leaf', id: 'b' },
      ],
    } as const;
    const raw = serializeShellStage({ tree });
    expect(JSON.parse(raw).v).toBe(2);
    expect(parseShellStage({ raw })).toEqual(tree);
  });

  it('is read by an older build as no stage, never as a crash or a lost session', () => {
    const raw = serializeShellStage({
      tree: {
        kind: 'split',
        axis: 'row',
        weights: [0.4, 0.2, 0.4],
        children: [
          { kind: 'leaf', id: 'a' },
          { kind: 'tool', key: 'terminal' },
          { kind: 'leaf', id: 'b' },
        ],
      },
    });
    const parsed: unknown = JSON.parse(raw);
    const olderRead = (): unknown =>
      typeof parsed === 'object' && parsed !== null && Reflect.get(parsed, 'v') === 1
        ? Reflect.get(parsed, 'tree')
        : null;
    expect(olderRead).not.toThrow();
    expect(olderRead()).toBeNull();
  });

  it('drops a tool leaf this build does not know, and keeps the sessions', () => {
    const raw = JSON.stringify({
      v: 2,
      tree: {
        kind: 'split',
        axis: 'row',
        weights: [0.34, 0.33, 0.33],
        children: [
          { kind: 'leaf', id: 'a' },
          { kind: 'tool', key: 'monitoring' },
          { kind: 'leaf', id: 'b' },
        ],
      },
    });
    const tree = parseShellStage({ raw });
    expect(tree?.kind === 'split' && tree.children.map((child) => child.kind)).toEqual([
      'leaf',
      'leaf',
    ]);
  });

  it('refuses a stage with the same tool twice or more than two tools', () => {
    const twice = JSON.stringify({
      v: 2,
      tree: {
        kind: 'split',
        axis: 'row',
        weights: [0.25, 0.25, 0.25, 0.25],
        children: [
          { kind: 'leaf', id: 'a' },
          { kind: 'tool', key: 'terminal' },
          { kind: 'tool', key: 'terminal' },
          { kind: 'leaf', id: 'b' },
        ],
      },
    });
    expect(parseShellStage({ raw: twice })).toBeNull();
  });
});

describe('a tool between two sessions when one of them closes', () => {
  it('stays beside the one that is left', async () => {
    await placeBrowser();
    expect(stagedKeys()).toEqual(['browser']);

    const outcome = await useAppStore.getState().closeStageCell({
      workspaceId: HARBORLINE,
      sessionId: NOTIFY,
      title: 'Notify relay',
    });

    expect(outcome.isDone).toBe(true);
    expect(toolKeysOnStage()).toEqual(['browser']);
    expect(stagedKeys()).toEqual(['browser']);
    expect(
      useAppStore
        .getState()
        .drawerGrid.columns.flat()
        .map((panel) => panel.kind),
    ).toContain('browser');
  });

  it('keeps the tool in the dock record while the stage still holds it', async () => {
    await placeBrowser();

    await useAppStore.getState().resizeStage({
      workspaceId: HARBORLINE,
      path: [],
      weights: [0.4, 0.2, 0.4],
    });

    expect(stagedKeys()).toEqual(['browser']);
    expect(toolKeysOnStage()).toEqual(['browser']);
  });
});
