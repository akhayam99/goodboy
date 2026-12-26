vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type ReminderEntry, type WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../storyHarness';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;
let otherWorkspaceId: WorkspaceId;

type FailParams = {
  readonly table: string;
};

type AddParams = {
  readonly text?: string;
  readonly kind?: ReminderEntry['kind'];
  readonly dueAt?: number | null;
};

const failNextWrite = ({ table }: FailParams) => {
  const db = storySqlite();
  const original = db.execute.bind(db);
  const execute = vi.spyOn(db, 'execute');
  execute.mockImplementation(async (sql, params) => {
    if (sql.includes(table)) {
      throw new Error('disk unavailable');
    }
    return original(sql, params);
  });
  return execute;
};

const lines = () =>
  useAppStore
    .getState()
    .captureEntries.filter((entry) => entry.workspaceId === workspaceId)
    .map((entry) => ({
      text: entry.text,
      isDone: entry.doneAt !== null,
    }));

const storedErrors = () =>
  useAppStore
    .getState()
    .notifications.filter((notification) => notification.kind === 'error')
    .map((notification) => notification.title);

const add = async ({
  text = 'Ping Teo about notify-relay',
  kind = 'reminder',
  dueAt,
}: AddParams) => {
  const result = await useAppStore.getState().addCaptureEntry({
    workspaceId,
    kind,
    text,
    trigger: kind === 'reminder' ? 'time' : 'none',
    dueAt: dueAt === undefined ? (kind === 'reminder' ? 500 : null) : dueAt,
    target: null,
    meeting: null,
    repoPath: null,
    isUndoable: true,
  });
  if (!result.isOk) {
    throw new Error('line not added');
  }
  return result.value;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  otherWorkspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: otherWorkspaceId, name: 'Northwind', slug: 'northwind' }),
  });
});

describe('the capture slice', () => {
  it('adds a line to the workspace it names and refuses empty text', async () => {
    const empty = await useAppStore.getState().addCaptureEntry({
      workspaceId,
      kind: 'todo',
      text: '   ',
      trigger: 'none',
      dueAt: null,
      target: null,
      meeting: null,
      repoPath: null,
      isUndoable: true,
    });
    await add({ text: ' Ping Teo about notify-relay ' });
    await useAppStore.getState().loadCaptureEntries({ workspaceId, doneSince: 0 });

    expect(empty.isOk).toBe(false);
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: false }]);
    expect(
      useAppStore.getState().captureEntries.some((entry) => entry.workspaceId === otherWorkspaceId),
    ).toBe(false);
  });

  it('keeps no line and reports once when the insert fails', async () => {
    const execute = failNextWrite({ table: 'reminders' });

    const result = await useAppStore.getState().addCaptureEntry({
      workspaceId,
      kind: 'todo',
      text: 'Merge ledger-core',
      trigger: 'none',
      dueAt: null,
      target: null,
      meeting: null,
      repoPath: null,
      isUndoable: true,
    });
    execute.mockRestore();

    expect(result.isOk).toBe(false);
    expect(lines()).toEqual([]);
    expect(useAppStore.getState().undoStack).toEqual([]);
    await vi.waitFor(() => {
      expect(storedErrors()).toEqual(["Couldn't save the line"]);
    });
  });

  it('undoes a save by deleting the line', async () => {
    await add({ kind: 'todo' });

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    await useAppStore.getState().loadCaptureEntries({ workspaceId, doneSince: 0 });

    expect(lines()).toEqual([]);
  });

  it('offers no undo for a save that asks for none', async () => {
    await useAppStore.getState().addCaptureEntry({
      workspaceId,
      kind: 'reminder',
      text: 'CI is green on #123',
      trigger: 'time',
      dueAt: 500,
      target: null,
      meeting: null,
      repoPath: null,
      isUndoable: false,
    });

    expect(useAppStore.getState().undoStack).toEqual([]);
  });

  it('marks a line done and undoes it from the toast', async () => {
    const entry = await add({});
    await useAppStore.getState().markCaptureDone({ workspaceId, entryId: entry.id });
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: true }]);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: false }]);
    await useAppStore.getState().loadCaptureEntries({ workspaceId, doneSince: 0 });
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: false }]);
  });

  it('keeps the line open when the done write fails', async () => {
    const entry = await add({});
    useAppStore.getState().clearUndoNotices({ ids: [] });
    const undoCount = useAppStore.getState().undoStack.length;
    const execute = failNextWrite({ table: 'reminders' });

    const result = await useAppStore.getState().markCaptureDone({ workspaceId, entryId: entry.id });
    execute.mockRestore();

    expect(result.isOk).toBe(false);
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: false }]);
    expect(useAppStore.getState().undoStack.length).toBe(undoCount);
  });

  it('adopts a done that landed while its answer was lost, and undoes it', async () => {
    const entry = await add({});
    const db = storySqlite();
    const original = db.execute.bind(db);
    const execute = vi.spyOn(db, 'execute');
    execute.mockImplementationOnce(async (sql, params) => {
      await original(sql, params);
      throw new Error('connection lost');
    });

    const lost = await useAppStore.getState().markCaptureDone({ workspaceId, entryId: entry.id });
    expect(lost.isOk).toBe(false);
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: false }]);

    const retried = await useAppStore
      .getState()
      .markCaptureDone({ workspaceId, entryId: entry.id });
    execute.mockRestore();

    expect(retried.isOk).toBe(true);
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: true }]);
    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    await useAppStore.getState().loadCaptureEntries({ workspaceId, doneSince: 0 });
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: false }]);
  });

  it('does not reopen a line that changed after it was done', async () => {
    const entry = await add({});
    await useAppStore.getState().markCaptureDone({ workspaceId, entryId: entry.id });
    await storySqlite().execute('UPDATE reminders SET done_at = done_at + 1 WHERE id = ?', [
      entry.id,
    ]);

    expect(await useAppStore.getState().undoLastOperation()).toBe(false);
    await useAppStore.getState().loadCaptureEntries({ workspaceId, doneSince: 0 });
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: true }]);
  });

  it('opens a done line again, and its undo marks it done as it was', async () => {
    const entry = await add({});
    const target = { workspaceId, entryId: entry.id };
    await useAppStore.getState().markCaptureDone(target);
    const doneAt = useAppStore.getState().captureEntries[0]?.doneAt;

    expect((await useAppStore.getState().reopenCapture(target)).isOk).toBe(true);
    expect(useAppStore.getState().captureEntries[0]?.doneAt).toBeNull();
    expect((await useAppStore.getState().reopenCapture(target)).isOk).toBe(false);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    await useAppStore.getState().loadCaptureEntries({ workspaceId, doneSince: 0 });
    expect(useAppStore.getState().captureEntries[0]?.doneAt).toBe(doneAt);
  });

  it('snoozes an open line, undoes the snooze and refuses a line that is gone', async () => {
    const entry = await add({});

    await useAppStore
      .getState()
      .snoozeCapture({ workspaceId, entryId: entry.id, snoozedUntil: 900 });
    const gone = await useAppStore.getState().snoozeCapture({
      workspaceId,
      entryId: brandId({ value: 'rem-gone' }),
      snoozedUntil: 900,
    });

    expect(useAppStore.getState().captureEntries[0]?.snoozedUntil).toBe(900);
    expect(gone.isOk).toBe(false);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    await useAppStore.getState().loadCaptureEntries({ workspaceId, doneSince: 0 });
    expect(useAppStore.getState().captureEntries[0]?.snoozedUntil).toBeNull();
  });

  it('edits a line, undoes the edit and refuses empty text', async () => {
    const entry = await add({ kind: 'todo' });

    const empty = await useAppStore
      .getState()
      .editCapture({ workspaceId, entryId: entry.id, text: '  ' });
    await useAppStore
      .getState()
      .editCapture({ workspaceId, entryId: entry.id, text: 'Review payments-api' });
    expect(empty.isOk).toBe(false);
    expect(lines()).toEqual([{ text: 'Review payments-api', isDone: false }]);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    await useAppStore.getState().loadCaptureEntries({ workspaceId, doneSince: 0 });
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: false }]);
  });

  it.each(['todo', 'reminder'] as const)(
    'writes the text and the date of a %s in one go, clears the snooze and undoes all of it',
    async (kind) => {
      const entry = await add({ kind });
      const target = { workspaceId, entryId: entry.id };
      await useAppStore.getState().snoozeCapture({ ...target, snoozedUntil: 900 });
      const before = useAppStore.getState().captureEntries[0];

      await useAppStore.getState().editCapture({ ...target, text: 'Call Robin', dueAt: 7_000 });
      const stored = async () => {
        await useAppStore.getState().loadCaptureEntries({ workspaceId, doneSince: 0 });
        return useAppStore.getState().captureEntries[0];
      };
      expect(await stored()).toMatchObject({
        kind: 'reminder',
        trigger: 'time',
        text: 'Call Robin',
        dueAt: 7_000,
        snoozedUntil: null,
      });

      expect(await useAppStore.getState().undoLastOperation()).toBe(true);
      expect(await stored()).toEqual(before);
    },
  );

  it('keeps the old text when the edit write fails', async () => {
    const entry = await add({ kind: 'todo' });
    const execute = failNextWrite({ table: 'reminders' });

    const result = await useAppStore
      .getState()
      .editCapture({ workspaceId, entryId: entry.id, text: 'Review payments-api' });
    execute.mockRestore();

    expect(result.isOk).toBe(false);
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: false }]);
  });

  it('deletes a line and brings it back with undo', async () => {
    const entry = await add({ kind: 'note' });

    await useAppStore.getState().deleteCapture({ workspaceId, entryId: entry.id });
    expect(lines()).toEqual([]);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    await useAppStore.getState().loadCaptureEntries({ workspaceId, doneSince: 0 });
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: false }]);
  });

  it('keeps the line when the delete write fails', async () => {
    const entry = await add({ kind: 'note' });
    const execute = failNextWrite({ table: 'reminders' });

    const result = await useAppStore.getState().deleteCapture({ workspaceId, entryId: entry.id });
    execute.mockRestore();

    expect(result.isOk).toBe(false);
    expect(lines()).toEqual([{ text: 'Ping Teo about notify-relay', isDone: false }]);
  });

  it('drops a late load for an older request', async () => {
    await add({ kind: 'todo' });
    const late = useAppStore.getState().loadCaptureEntries({ workspaceId, doneSince: 0 });
    await add({ text: 'Second line', kind: 'todo' });
    await late;

    expect(lines().map((line) => line.text)).toEqual(
      expect.arrayContaining(['Ping Teo about notify-relay', 'Second line']),
    );
    expect(lines()).toHaveLength(2);
  });
});
