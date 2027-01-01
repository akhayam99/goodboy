import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { paneLeavesOf } from '@goodboy/ui';
import { PANE_ROOT_ID } from '@goodboy/ui/pane-grid';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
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
import { STAGE_NOT_HERE } from '../../store/slices/shellStage/stageRefusals';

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
const NORTHWIND = brandId<SessionId>({ value: 'session-northwind-docs' });

let useAppStore: StoryStore;
let closeStageSession: typeof import('./closeStageSession').closeStageSession;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ closeStageSession } = await import('./closeStageSession'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: HARBORLINE, name: 'Harborline', slug: 'harborline' }),
  });
  const sessions = [LEDGER, NOTIFY, NORTHWIND].map((id) =>
    buildStorySession({ id, workspaceId: HARBORLINE, goal: id }),
  );
  for (const session of sessions) {
    await insertSession(db, session);
  }
  useAppStore.setState({
    sessions,
    currentWorkspaceId: HARBORLINE,
    currentSessionId: LEDGER,
    shellStage: {},
    shellStageNotice: {},
    undoStack: [],
  });
  dockGridOwner.take({ workspaceId: HARBORLINE });
  await useAppStore.getState().openBesideOnStage({
    workspaceId: HARBORLINE,
    anchorId: LEDGER,
    sessionId: NOTIFY,
    side: 'right',
    title: '',
  });
});

const idsOnStage = (): ReadonlyArray<string> =>
  paneLeavesOf({ tree: useAppStore.getState().shellStage[HARBORLINE] ?? null }).map(
    (leaf) => leaf.id,
  );

describe('closing a cell of the stage', () => {
  it('closes the cell and says nothing', async () => {
    await closeStageSession({ sessionId: NOTIFY });

    expect(useAppStore.getState().shellStage[HARBORLINE] ?? null).toBeNull();
    expect(useAppStore.getState().shellStageNotice[HARBORLINE] ?? null).toBeNull();
  });

  it('says its sentence in the stage notice when the close is refused', async () => {
    await closeStageSession({ sessionId: NORTHWIND });

    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
    expect(useAppStore.getState().shellStageNotice[HARBORLINE]).toBe(STAGE_NOT_HERE);
  });

  it.each(['left', 'right', 'top', 'bottom'] as const)(
    'opens the other session, never the tool, with a tool on the %s',
    async (side) => {
      useAppStore.getState().openDrawer({ kind: 'browser', sessionId: null, payload: null });
      const outcome = await useAppStore.getState().placeToolOnStage({
        workspaceId: HARBORLINE,
        key: 'browser',
        sessionId: LEDGER,
        anchorId: PANE_ROOT_ID,
        side,
        title: 'Browser',
      });
      expect(outcome.isDone).toBe(true);

      await closeStageSession({ sessionId: LEDGER });

      expect(useAppStore.getState().currentSessionId).toBe(NOTIFY);
      expect(idsOnStage()).toEqual([NOTIFY]);
    },
  );

  it('closes the only session beside a tool, and opens nothing in its place', async () => {
    await closeStageSession({ sessionId: NOTIFY });
    useAppStore.getState().openDrawer({ kind: 'browser', sessionId: null, payload: null });
    await useAppStore.getState().placeToolOnStage({
      workspaceId: HARBORLINE,
      key: 'browser',
      sessionId: LEDGER,
      anchorId: PANE_ROOT_ID,
      side: 'left',
      title: 'Browser',
    });

    await closeStageSession({ sessionId: LEDGER });

    expect(useAppStore.getState().currentSessionId).toBeNull();
  });
});
