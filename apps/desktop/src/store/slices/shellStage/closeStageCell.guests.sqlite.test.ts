import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { paneLeavesOf, paneToolsOf } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { dockGridOwner } from '../drawer/dockGridWrites';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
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

describe('closing one of two sessions beside a tool', () => {
  it('leaves the tool where it is, and one undo brings the session back', async () => {
    const outcome = await useAppStore.getState().closeStageCell({
      workspaceId: HARBORLINE,
      sessionId: NOTIFY,
      title: 'Notify relay',
    });

    expect(outcome.isDone).toBe(true);
    expect(paneLeavesOf({ tree: tree() }).map((leaf) => leaf.id)).toEqual([LEDGER]);
    expect(paneToolsOf({ tree: tree() }).map((tool) => tool.key)).toEqual(['browser']);
    expect(stagedKeys()).toEqual(['browser']);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);

    expect(paneLeavesOf({ tree: tree() }).map((leaf) => leaf.id)).toEqual([LEDGER, NOTIFY]);
    expect(stagedKeys()).toEqual(['browser']);
  });
});

const DEV = brandId<TerminalTabId>({ value: 'tab-harborline-dev' });
const LOGS = brandId<TerminalTabId>({ value: 'tab-harborline-logs' });

describe('retiring a staged extra Terminal panel', () => {
  it('removes its stage cell with it and brings it back on undo', async () => {
    const store = useAppStore.getState();
    await store.returnToolFromStage({
      workspaceId: HARBORLINE,
      key: 'browser',
      title: 'Browser',
    });
    store.openDrawer({ kind: 'terminal', sessionId: null, payload: { terminalId: DEV } });
    await store.splitTerminalShell({
      workspaceId: HARBORLINE,
      shellId: LOGS,
      side: 'right',
    });
    const placed = await store.placeToolOnStage({
      workspaceId: HARBORLINE,
      key: 'terminal:2',
      sessionId: LEDGER,
      anchorId: LEDGER,
      side: 'right',
      title: 'Terminal 2',
    });
    expect(placed.isDone).toBe(true);
    expect(paneToolsOf({ tree: tree() }).map((tool) => tool.key)).toEqual(['terminal:2']);

    await store.joinTerminalShell({
      workspaceId: HARBORLINE,
      shellId: LOGS,
      panelKey: 'terminal',
      index: 0,
    });

    expect(paneToolsOf({ tree: tree() })).toEqual([]);
    expect(stagedKeys()).toEqual([]);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);

    expect(paneToolsOf({ tree: tree() }).map((tool) => tool.key)).toEqual(['terminal:2']);
    expect(stagedKeys()).toEqual(['terminal:2']);
  });
});
