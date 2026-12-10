import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { paneLeavesOf } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import { openSessionBeside } from './openSessionBeside';
import { closeSessionCell } from './closeSessionCell';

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
  for (const id of [LEDGER, NOTIFY]) {
    await insertSession(db, buildStorySession({ id, workspaceId: HARBORLINE, goal: id }));
  }
  useAppStore.setState({
    shellStage: {},
    shellStageNotice: {},
    undoStack: [],
    currentWorkspaceId: HARBORLINE,
    currentSessionId: LEDGER,
    sessions: [
      buildStorySession({ id: LEDGER, workspaceId: HARBORLINE, goal: 'Ledger core' }),
      buildStorySession({ id: NOTIFY, workspaceId: HARBORLINE, goal: 'Notify relay' }),
    ],
  });
});

const idsOnStage = (): ReadonlyArray<string> =>
  paneLeavesOf({ tree: useAppStore.getState().shellStage[HARBORLINE] ?? null }).map(
    (leaf) => leaf.id,
  );

describe('opening a session beside the one in front', () => {
  it('puts it on the right and gives it the focus', async () => {
    const outcome = await openSessionBeside({ sessionId: NOTIFY });

    expect(outcome.isDone).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
    expect(useAppStore.getState().currentSessionId).toBe(NOTIFY);
  });

  it('puts it on the side asked for', async () => {
    await openSessionBeside({ sessionId: NOTIFY, side: 'left' });

    expect(idsOnStage()).toEqual([NOTIFY, LEDGER]);
  });
});

describe('closing a cell', () => {
  it('leaves the other session in front and offers Undo, which brings the cell back', async () => {
    await openSessionBeside({ sessionId: NOTIFY });

    closeSessionCell({ sessionId: NOTIFY });
    await vi.waitFor(() => expect(idsOnStage()).toEqual([]));

    expect(useAppStore.getState().currentSessionId).toBe(LEDGER);
    const entry = useAppStore.getState().undoStack.at(-1);
    expect(entry).toBeDefined();
    await entry?.undo();
    await vi.waitFor(() => expect(idsOnStage()).toEqual([LEDGER, NOTIFY]));
  });
});
