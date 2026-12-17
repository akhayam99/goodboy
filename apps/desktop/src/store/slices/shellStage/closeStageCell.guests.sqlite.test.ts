import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { paneToolsOf } from '@goodboy/ui';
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
  dockGridOwner.take({ sessionId: LEDGER });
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
    sessionId: LEDGER,
    key: 'browser',
    anchorId: LEDGER,
    side: 'right',
    title: 'Browser',
  });
});

const tree = () => useAppStore.getState().shellStage[HARBORLINE] ?? null;

const stagedKeys = (): ReadonlyArray<string> => useAppStore.getState().drawerGrid.stage?.keys ?? [];

describe('closing a session pane that leaves the staged tools without a stage', () => {
  it('puts the tools back on the stage together with the tree on one undo', async () => {
    const outcome = await useAppStore.getState().closeStageCell({
      workspaceId: HARBORLINE,
      sessionId: NOTIFY,
      title: 'Notify relay',
    });

    expect(outcome.isDone).toBe(true);
    expect(paneToolsOf({ tree: tree() })).toEqual([]);
    expect(stagedKeys()).toEqual([]);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);

    expect(paneToolsOf({ tree: tree() }).map((tool) => tool.key)).toEqual(['browser']);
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
      sessionId: LEDGER,
      key: 'browser',
      title: 'Browser',
    });
    store.openDrawer({ kind: 'terminal', sessionId: null, payload: { terminalId: DEV } });
    await store.splitTerminalShell({
      workspaceId: HARBORLINE,
      sessionId: LEDGER,
      shellId: LOGS,
      side: 'right',
    });
    const placed = await store.placeToolOnStage({
      workspaceId: HARBORLINE,
      sessionId: LEDGER,
      key: 'terminal:2',
      anchorId: LEDGER,
      side: 'right',
      title: 'Terminal 2',
    });
    expect(placed.isDone).toBe(true);
    expect(paneToolsOf({ tree: tree() }).map((tool) => tool.key)).toEqual(['terminal:2']);

    await store.joinTerminalShell({
      workspaceId: HARBORLINE,
      sessionId: LEDGER,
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
