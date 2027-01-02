import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { paneLeavesOf, type PaneZone } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { STAGE_NOT_HERE } from '../../../../store/slices/shellStage/stageRefusals';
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
const PAYMENTS = brandId<SessionId>({ value: 'session-payments-api' });
const NORTHWIND = brandId<SessionId>({ value: 'session-northwind-docs' });
const RECT = { x: 0, y: 0, width: 100, height: 100 } as const;

let useAppStore: StoryStore;
let dropOnStage: typeof import('./dropOnStage').dropOnStage;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ dropOnStage } = await import('./dropOnStage'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: HARBORLINE, name: 'Harborline', slug: 'harborline' }),
  });
  const sessions = [LEDGER, NOTIFY, PAYMENTS, NORTHWIND].map((id) =>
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
  for (const [anchorId, sessionId] of [
    [LEDGER, NOTIFY],
    [NOTIFY, PAYMENTS],
  ] as const) {
    await useAppStore.getState().openBesideOnStage({
      workspaceId: HARBORLINE,
      anchorId,
      viewId: sessionId,
      side: 'right',
      title: '',
    });
  }
});

const idsOnStage = (): ReadonlyArray<string> =>
  paneLeavesOf({ tree: useAppStore.getState().shellStage[HARBORLINE] ?? null }).map(
    (leaf) => leaf.id,
  );

type EdgeParams = {
  readonly anchorId: string;
  readonly side: 'left' | 'right' | 'top' | 'bottom';
};

const edgeOf = ({ anchorId, side }: EdgeParams): PaneZone => ({
  kind: 'edge',
  anchorId,
  side,
  rect: RECT,
});

describe('dropping a placed session on the stage', () => {
  it('moves it to the top of another cell and undoes the move', async () => {
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY, PAYMENTS]);

    await dropOnStage({
      request: { id: LEDGER, zone: edgeOf({ anchorId: PAYMENTS, side: 'top' }) },
    });

    const tree = useAppStore.getState().shellStage[HARBORLINE];
    expect(idsOnStage()).toEqual([NOTIFY, LEDGER, PAYMENTS]);
    expect(
      tree?.kind === 'split' && tree.children[1]?.kind === 'split' && tree.children[1].axis,
    ).toBe('column');
    expect(await useAppStore.getState().undoLastOperation({})).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY, PAYMENTS]);
  });

  it('moves it to the bottom of another cell', async () => {
    await dropOnStage({
      request: { id: PAYMENTS, zone: edgeOf({ anchorId: LEDGER, side: 'bottom' }) },
    });

    const tree = useAppStore.getState().shellStage[HARBORLINE];
    expect(idsOnStage()).toEqual([LEDGER, PAYMENTS, NOTIFY]);
    expect(
      tree?.kind === 'split' && tree.children[0]?.kind === 'split' && tree.children[0].axis,
    ).toBe('column');
  });

  it('swaps it with the cell it lands on, and undoes the swap', async () => {
    await dropOnStage({
      request: { id: LEDGER, zone: { kind: 'swap', targetId: PAYMENTS, rect: RECT } },
    });

    expect(idsOnStage()).toEqual([PAYMENTS, NOTIFY, LEDGER]);
    expect(await useAppStore.getState().undoLastOperation({})).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY, PAYMENTS]);
  });

  it('leaves the layout as it was and shows the error when the write fails', async () => {
    const before = useAppStore.getState().shellStage[HARBORLINE];
    await storySqlite().execute('DROP TABLE workspace_values');

    await dropOnStage({
      request: { id: LEDGER, zone: edgeOf({ anchorId: PAYMENTS, side: 'top' }) },
    });

    expect(useAppStore.getState().shellStage[HARBORLINE]).toBe(before);
    expect(useAppStore.getState().notifications.some((row) => row.kind === 'error')).toBe(true);
  });

  it('writes to the workspace the drop started in, not the one it ends in', async () => {
    const pending = dropOnStage({
      request: { id: LEDGER, zone: edgeOf({ anchorId: PAYMENTS, side: 'top' }) },
    });
    useAppStore.setState({
      currentWorkspaceId: brandId<WorkspaceId>({ value: 'workspace-northwind' }),
    });
    await pending;

    expect(idsOnStage()).toEqual([NOTIFY, LEDGER, PAYMENTS]);
  });

  it('says its sentence in the stage notice when a swap is refused', async () => {
    const isDone = await dropOnStage({
      request: {
        id: LEDGER,
        zone: { kind: 'swap', targetId: 'session-gone', rect: RECT },
      },
    });

    expect(isDone).toBe(false);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY, PAYMENTS]);
    expect(useAppStore.getState().shellStageNotice[HARBORLINE]).toBe(STAGE_NOT_HERE);
  });

  it('says its sentence in the stage notice when showing a session here is refused', async () => {
    const isDone = await dropOnStage({
      request: {
        id: NORTHWIND,
        zone: { kind: 'swap', targetId: 'session-gone', rect: RECT },
      },
    });

    expect(isDone).toBe(false);
    expect(useAppStore.getState().shellStageNotice[HARBORLINE]).toBe(STAGE_NOT_HERE);
  });
});
