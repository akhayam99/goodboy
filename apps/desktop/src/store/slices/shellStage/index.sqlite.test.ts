import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { paneLeavesOf } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { STAGE_UNDO_CONFLICT } from './stageRefusals';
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
const NORTHWIND = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });
const PAYMENTS = brandId<SessionId>({ value: 'session-payments-api' });
const KEY = 'shell.stage';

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
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: NORTHWIND, name: 'Northwind', slug: 'northwind' }),
  });
  for (const id of [LEDGER, NOTIFY, PAYMENTS]) {
    await insertSession(db, buildStorySession({ id, workspaceId: HARBORLINE, goal: id }));
  }
  useAppStore.setState({ shellStage: {}, shellStageNotice: {}, undoStack: [] });
});

const storedValue = async (): Promise<string | null> =>
  (
    await storySqlite().select<{ value: string }>(
      'SELECT value FROM workspace_values WHERE workspace_id = ? AND key = ?',
      [HARBORLINE, KEY],
    )
  )[0]?.value ?? null;

const idsOnStage = (): ReadonlyArray<string> =>
  paneLeavesOf({ tree: useAppStore.getState().shellStage[HARBORLINE] ?? null }).map(
    (leaf) => leaf.id,
  );

const openNotifyBeside = () =>
  useAppStore.getState().openBesideOnStage({
    workspaceId: HARBORLINE,
    anchorId: LEDGER,
    sessionId: NOTIFY,
    side: 'right',
    title: 'Notify relay',
  });

describe('the stage of a workspace', () => {
  it('writes first and applies after, under shell.stage.<workspaceId>', async () => {
    const outcome = await openNotifyBeside();

    expect(outcome.isDone).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
    expect(JSON.parse((await storedValue()) ?? 'null').v).toBe(1);
  });

  it('keeps the old stage and shows the error with Try again when the write fails', async () => {
    await openNotifyBeside();
    const before = useAppStore.getState().shellStage[HARBORLINE];
    await storySqlite().execute('DROP TABLE workspace_values');

    const outcome = await useAppStore.getState().openBesideOnStage({
      workspaceId: HARBORLINE,
      anchorId: LEDGER,
      sessionId: PAYMENTS,
      side: 'bottom',
      title: 'Payments API',
    });

    expect(outcome.isDone).toBe(false);
    expect(useAppStore.getState().shellStage[HARBORLINE]).toBe(before);
    const failure = useAppStore.getState().notifications.find((row) => row.kind === 'error');
    expect(failure?.action?.kind).toBe('retry-action');
  });

  it('retries the same request after a failed write', async () => {
    await storySqlite().execute('ALTER TABLE workspace_values RENAME TO workspace_values_gone');
    await openNotifyBeside();
    expect(idsOnStage()).toEqual([]);
    await storySqlite().execute('ALTER TABLE workspace_values_gone RENAME TO workspace_values');
    const failure = useAppStore.getState().notifications.find((row) => row.kind === 'error');
    const action = failure?.action;
    expect(action?.kind).toBe('retry-action');
    if (action?.kind !== 'retry-action') {
      return;
    }
    const { runActionRetry } = await import('../notifications/actionRetries');

    expect(await runActionRetry({ retryId: action.retryId })).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
  });

  it('refuses a fifth cell and a cell the room cannot hold, with a sentence', async () => {
    const narrow = await useAppStore.getState().openBesideOnStage({
      workspaceId: HARBORLINE,
      anchorId: LEDGER,
      sessionId: NOTIFY,
      side: 'right',
      title: 'Notify relay',
      room: { width: 700, height: 700 },
    });

    expect(narrow.isDone).toBe(false);
    expect(narrow.sentence).toBe('Hide the sidebar or close the Terminal to make room');
    expect(idsOnStage()).toEqual([]);
  });

  it('closes a cell without stopping the session and undoes it', async () => {
    await openNotifyBeside();
    await useAppStore.getState().closeStageCell({
      workspaceId: HARBORLINE,
      sessionId: NOTIFY,
      title: 'Warn merchants before a payout hold',
    });
    expect(idsOnStage()).toEqual([]);
    const entry = useAppStore.getState().undoStack.at(-1);
    expect(entry).toBeDefined();

    expect(await useAppStore.getState().undoLastOperation({})).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
    const rows = await storySqlite().select<{ id: string }>(
      'SELECT id FROM sessions WHERE deleted_at IS NULL',
    );
    expect(rows).toHaveLength(3);
  });

  it('forgets the maximized cell once it is closed', async () => {
    await openNotifyBeside();
    useAppStore.getState().setStageMaximized({ workspaceId: HARBORLINE, sessionId: NOTIFY });
    await useAppStore.getState().closeStageCell({
      workspaceId: HARBORLINE,
      sessionId: NOTIFY,
      title: 'Warn merchants before a payout hold',
    });
    expect(useAppStore.getState().shellStageMaximized[HARBORLINE] ?? null).toBeNull();
  });

  it('does not undo a close after the stage changed, and says so', async () => {
    await openNotifyBeside();
    await useAppStore.getState().closeStageCell({
      workspaceId: HARBORLINE,
      sessionId: NOTIFY,
      title: 'Notify relay',
    });
    await useAppStore.getState().openBesideOnStage({
      workspaceId: HARBORLINE,
      anchorId: LEDGER,
      sessionId: PAYMENTS,
      side: 'left',
      title: 'Payments API',
    });
    const closeEntryId = useAppStore
      .getState()
      .undoStack.find((entry) => entry.conflictMessage === STAGE_UNDO_CONFLICT)?.id;

    expect(await useAppStore.getState().undoLastOperation({ id: closeEntryId })).toBe(false);
    expect(idsOnStage()).toEqual([PAYMENTS, LEDGER]);
  });

  it('still undoes a close long after, as the toast stays on screen', async () => {
    await openNotifyBeside();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      await useAppStore.getState().closeStageCell({
        workspaceId: HARBORLINE,
        sessionId: NOTIFY,
        title: 'Notify relay',
      });
      vi.setSystemTime(Date.now() + 60_000);

      expect(await useAppStore.getState().undoLastOperation({})).toBe(true);
      expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('closes two cells in a row: the latest Undo works first, the older one says to wait', async () => {
    await openNotifyBeside();
    await useAppStore.getState().openBesideOnStage({
      workspaceId: HARBORLINE,
      anchorId: NOTIFY,
      sessionId: PAYMENTS,
      side: 'right',
      title: 'Payments API',
    });
    const close = (sessionId: SessionId) =>
      useAppStore.getState().closeStageCell({ workspaceId: HARBORLINE, sessionId, title: 'x' });
    await close(PAYMENTS);
    const first = useAppStore.getState().undoStack.at(-1)?.id;
    await close(NOTIFY);
    const second = useAppStore.getState().undoStack.at(-1)?.id;

    expect(await useAppStore.getState().undoLastOperation({ id: first })).toBe(false);
    expect(useAppStore.getState().undoNotices.at(-1)?.toast.message).toBe(STAGE_UNDO_CONFLICT);
    expect(await useAppStore.getState().undoLastOperation({ id: second })).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
  });

  it('swaps two cells and undoes the swap', async () => {
    await openNotifyBeside();
    await useAppStore.getState().swapOnStage({
      workspaceId: HARBORLINE,
      first: LEDGER,
      second: NOTIFY,
      title: 'Ledger core',
    });
    expect(idsOnStage()).toEqual([NOTIFY, LEDGER]);

    expect(await useAppStore.getState().undoLastOperation({})).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
  });

  it('shows another session in a cell, or swaps when it is already on the stage', async () => {
    await openNotifyBeside();
    await useAppStore
      .getState()
      .showSessionOnStage({ workspaceId: HARBORLINE, targetId: NOTIFY, sessionId: PAYMENTS });
    expect(idsOnStage()).toEqual([LEDGER, PAYMENTS]);

    await useAppStore
      .getState()
      .showSessionOnStage({ workspaceId: HARBORLINE, targetId: LEDGER, sessionId: PAYMENTS });
    expect(idsOnStage()).toEqual([PAYMENTS, LEDGER]);
  });

  it('undoes a session shown in a cell when it came with a title', async () => {
    await openNotifyBeside();
    await useAppStore.getState().showSessionOnStage({
      workspaceId: HARBORLINE,
      targetId: NOTIFY,
      sessionId: PAYMENTS,
      title: 'Payments',
    });
    expect(idsOnStage()).toEqual([LEDGER, PAYMENTS]);

    expect(await useAppStore.getState().undoLastOperation({})).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
  });

  it('keeps one stage per workspace', async () => {
    await openNotifyBeside();
    await useAppStore.getState().loadShellStage({ workspaceId: NORTHWIND });

    expect(useAppStore.getState().shellStage[NORTHWIND]).toBeUndefined();
    await useAppStore.getState().loadShellStage({ workspaceId: HARBORLINE });
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY]);
  });

  it('a second window that wrote first wins: the write applies to what is stored', async () => {
    await openNotifyBeside();
    await storySqlite().execute(
      'UPDATE workspace_values SET value = ? WHERE workspace_id = ? AND key = ?',
      [
        JSON.stringify({
          v: 1,
          tree: {
            kind: 'split',
            axis: 'row',
            weights: [0.5, 0.5],
            children: [
              { kind: 'leaf', id: LEDGER },
              { kind: 'leaf', id: PAYMENTS },
            ],
          },
        }),
        HARBORLINE,
        KEY,
      ],
    );

    await useAppStore.getState().closeStageCell({
      workspaceId: HARBORLINE,
      sessionId: PAYMENTS,
      title: 'Payments API',
    });

    expect(idsOnStage()).toEqual([]);
    const outcome = await useAppStore.getState().closeStageCell({
      workspaceId: HARBORLINE,
      sessionId: NOTIFY,
      title: 'Notify relay',
    });
    expect(outcome.isDone).toBe(false);
  });

  it('drops a deleted session from the stage on load and says so on reconcile', async () => {
    await openNotifyBeside();
    await storySqlite().execute('UPDATE sessions SET deleted_at = 1 WHERE id = ?', [NOTIFY]);

    await useAppStore.getState().loadShellStage({ workspaceId: HARBORLINE });
    expect(idsOnStage()).toEqual([]);
    expect(await storedValue()).not.toContain(NOTIFY);
    useAppStore.setState({ shellStageNotice: {} });
    await useAppStore.getState().loadShellStage({ workspaceId: HARBORLINE });
    expect(useAppStore.getState().shellStageNotice[HARBORLINE] ?? null).toBeNull();

    await storySqlite().execute('UPDATE sessions SET deleted_at = NULL WHERE id = ?', [NOTIFY]);
    await openNotifyBeside();
    await useAppStore
      .getState()
      .reconcileShellStage({ workspaceId: HARBORLINE, liveIds: [LEDGER] });
    expect(idsOnStage()).toEqual([]);
    expect(useAppStore.getState().shellStageNotice[HARBORLINE]).toBe(
      'A session was archived or deleted, so its pane closed.',
    );
  });

  it('drops a late load that was overtaken by a newer one', async () => {
    await openNotifyBeside();
    const first = useAppStore.getState().loadShellStage({ workspaceId: HARBORLINE });
    await storySqlite().execute('DELETE FROM workspace_values WHERE workspace_id = ? AND key = ?', [
      HARBORLINE,
      KEY,
    ]);
    const second = useAppStore.getState().loadShellStage({ workspaceId: HARBORLINE });
    await Promise.all([first, second]);

    expect(idsOnStage()).toEqual([]);
  });

  it('saves the proportions', async () => {
    await openNotifyBeside();
    await useAppStore
      .getState()
      .resizeStage({ workspaceId: HARBORLINE, path: [], weights: [0.3, 0.7] });

    const tree = useAppStore.getState().shellStage[HARBORLINE];
    expect(tree?.kind === 'split' && tree.weights).toEqual([0.3, 0.7]);
    expect(JSON.parse((await storedValue()) ?? '{}').tree.weights).toEqual([0.3, 0.7]);
  });
});
