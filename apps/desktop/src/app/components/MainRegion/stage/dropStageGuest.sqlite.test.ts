import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { paneRectsOf, paneToolsOf } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { dockGridOwner } from '../../../../store/slices/drawer/dockGridWrites';
import type { DrawerRequest } from '../../../../store/slices/drawer/state';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  type StoryStore,
} from '../../../../store/storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });
const BROWSER: DrawerRequest = { kind: 'browser', sessionId: null, payload: null };

let useAppStore: StoryStore;
let dropStageGuest: typeof import('./dropStageGuest').dropStageGuest;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ dropStageGuest } = await import('./dropStageGuest'));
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
  useAppStore.getState().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
  await useAppStore.getState().openBesideOnStage({
    workspaceId: HARBORLINE,
    anchorId: LEDGER,
    sessionId: NOTIFY,
    side: 'right',
    title: 'Notify relay',
  });
  await useAppStore.getState().placeToolOnStage({
    workspaceId: HARBORLINE,
    key: 'browser',
    sessionId: LEDGER,
    anchorId: LEDGER,
    side: 'right',
    title: 'Browser',
  });
});

const tree = () => useAppStore.getState().shellStage[HARBORLINE] ?? null;

const stagedKeys = (): ReadonlyArray<string> => useAppStore.getState().drawerGrid.stage?.keys ?? [];

const orderOf = (): ReadonlyArray<string> =>
  [...paneRectsOf({ tree: tree(), width: 1600, height: 800 })]
    .sort((first, second) => first.x - second.x)
    .map((entry) => entry.id);

describe('a guest dragged from the stage', () => {
  it('moves to another place on the stage', async () => {
    expect(orderOf()).toEqual(['session-ledger-core', 'browser', 'session-notify-relay']);

    const isDone = await dropStageGuest({
      toolKey: 'browser',
      target: { at: 'stage', anchorId: NOTIFY, side: 'right' },
    });

    expect(isDone).toBe(true);
    expect(orderOf()).toEqual(['session-ledger-core', 'session-notify-relay', 'browser']);
    expect(stagedKeys()).toEqual(['browser']);
  });

  it('goes back to the dock from a dock target and frees the stage', async () => {
    const isDone = await dropStageGuest({
      toolKey: 'browser',
      target: { at: 'beside', key: 'monitoring', side: 'after' },
    });

    expect(isDone).toBe(true);
    expect(paneToolsOf({ tree: tree() })).toEqual([]);
    expect(stagedKeys()).toEqual([]);
    expect(
      useAppStore
        .getState()
        .drawerGrid.columns.flat()
        .map((panel) => panel.kind),
    ).toContain('browser');
  });

  it('goes back to the dock with one undo that puts it on the stage again', async () => {
    const stackBefore = useAppStore.getState().undoStack.length;

    await dropStageGuest({
      toolKey: 'browser',
      target: { at: 'beside', key: 'monitoring', side: 'after' },
    });

    expect(useAppStore.getState().undoStack.length - stackBefore).toBe(1);
    await useAppStore.getState().undoLastOperation();
    expect(stagedKeys()).toEqual(['browser']);
    expect(paneToolsOf({ tree: tree() }).map((tool) => tool.key)).toEqual(['browser']);
  });

  it('keeps the guest where it is when nothing was chosen', async () => {
    const before = tree();

    expect(await dropStageGuest({ toolKey: 'browser', target: null })).toBe(false);

    expect(tree()).toBe(before);
    expect(stagedKeys()).toEqual(['browser']);
  });

  it('keeps the stage and the dock as they were when the stage write fails', async () => {
    const stageBefore = tree();
    const gridBefore = useAppStore.getState().drawerGrid;
    await storySqlite().execute('DROP TABLE workspace_values');

    const isDone = await dropStageGuest({
      toolKey: 'browser',
      target: { at: 'beside', key: 'monitoring', side: 'after' },
    });

    expect(isDone).toBe(false);
    expect(tree()).toBe(stageBefore);
    expect(useAppStore.getState().drawerGrid).toBe(gridBefore);
  });
});
