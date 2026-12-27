// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertReminderEntry, insertWorkspace, readReminderEntry } from '@goodboy/db';
import type { ReminderEntry, WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { noteEntryOf } from '../../../features/capture/testing/noteEntryOf';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../storyHarness';

type AtParams = {
  readonly month?: number;
  readonly day: number;
  readonly hour?: number;
};

const at = ({ month = 12, day, hour = 9 }: AtParams): number =>
  new Date(2026, month - 1, day, hour).getTime();

const NOW = at({ day: 26, hour: 16 });

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;
let line: ReminderEntry;

const store = () => useAppStore.getState();
const target = () => ({ workspaceId, entryId: line.id });
const shown = () => store().captureEntries.find(({ id }) => id === line.id);
const stored = () => readReminderEntry({ db: storySqlite(), workspaceId, reminderId: line.id });

const seed = async (patch: Partial<Omit<ReminderEntry, 'id'>>): Promise<void> => {
  line = noteEntryOf({
    id: `repeat-${workspaceId}`,
    workspaceId,
    kind: 'reminder',
    trigger: 'time',
    text: 'Check the backups',
    dueAt: at({ day: 28 }),
    repeatRule: 'week:1@540',
    ...patch,
  });
  await insertReminderEntry({ db: storySqlite(), entry: line });
  await store().loadCaptureEntries({ workspaceId, doneSince: 0 });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a note that repeats', () => {
  it('goes from three missed ones to the next date with one Done, and Undo brings them back', async () => {
    await seed({ dueAt: at({ day: 7 }), snoozedUntil: at({ day: 22 }) });

    expect((await store().markCaptureDone(target())).isOk).toBe(true);
    expect(await stored()).toMatchObject({
      doneAt: null,
      dueAt: at({ day: 28 }),
      snoozedUntil: null,
      repeatRule: 'week:1@540',
    });
    expect(shown()?.dueAt).toBe(at({ day: 28 }));

    expect(await store().undoLastOperation()).toBe(true);
    expect(await stored()).toEqual(line);
    expect(shown()).toEqual(line);
  });

  it('skips the date that waits, and never one more', async () => {
    await seed({});
    await store().markCaptureDone(target());

    expect((await stored())?.dueAt).toBe(new Date(2027, 0, 4, 9).getTime());
  });

  it('advances once when two windows press Done, and shows what the first one wrote', async () => {
    await seed({ dueAt: at({ day: 21 }) });
    const stale = store().captureEntries;
    await store().markCaptureDone(target());
    useAppStore.setState({ captureEntries: stale });

    expect((await store().markCaptureDone(target())).isOk).toBe(true);
    expect((await stored())?.dueAt).toBe(at({ day: 28 }));
    expect(shown()?.dueAt).toBe(at({ day: 28 }));
    expect(store().undoStack).toHaveLength(1);
  });

  it('gives no Undo over a date that moved since', async () => {
    await seed({ dueAt: at({ day: 21 }) });
    await store().markCaptureDone(target());
    await storySqlite().execute('UPDATE reminders SET due_at = 5 WHERE id = ?', [line.id]);

    expect(await store().undoLastOperation()).toBe(false);
    expect((await stored())?.dueAt).toBe(5);
  });

  it('moves only this time with Later', async () => {
    await seed({ dueAt: at({ day: 21 }) });
    await store().snoozeCapture({ ...target(), snoozedUntil: at({ day: 27 }) });

    expect(await stored()).toMatchObject({
      dueAt: at({ day: 21 }),
      snoozedUntil: at({ day: 27 }),
      repeatRule: 'week:1@540',
    });
    vi.setSystemTime(at({ day: 27, hour: 10 }));
    await store().markCaptureDone(target());
    expect((await stored())?.dueAt).toBe(at({ day: 28 }));
  });

  it('stops: the note and one last reminder stay, and Undo makes it repeat again', async () => {
    await seed({ dueAt: at({ day: 7 }) });

    expect((await store().stopCaptureRepeat(target())).isOk).toBe(true);
    expect(await stored()).toMatchObject({
      dueAt: at({ day: 21 }),
      repeatRule: null,
      doneAt: null,
    });
    expect((await store().stopCaptureRepeat(target())).isOk).toBe(false);

    expect(await store().undoLastOperation()).toBe(true);
    expect(await stored()).toEqual(line);
  });

  it('keeps a rule it does not know, and Done ends the note like any other', async () => {
    await seed({ dueAt: at({ day: 21 }), repeatRule: 'moon:3@540' });

    await store().markCaptureDone(target());
    expect(await stored()).toMatchObject({ doneAt: NOW, repeatRule: 'moon:3@540' });
    await store().undoLastOperation();
    expect(await stored()).toEqual(line);
  });

  it('keeps the old date when the write fails', async () => {
    await seed({ dueAt: at({ day: 21 }) });
    const db = storySqlite();
    vi.spyOn(db, 'execute').mockRejectedValueOnce(new Error('disk unavailable'));

    expect((await store().markCaptureDone(target())).isOk).toBe(false);
    expect(shown()).toEqual(line);
  });

  it('is saved, deleted and brought back with its rule', async () => {
    const added = await store().addCaptureEntry({
      workspaceId,
      kind: 'reminder',
      text: 'Send the hours',
      trigger: 'time',
      dueAt: at({ day: 28 }),
      repeatRule: 'day@540',
      target: null,
      meeting: null,
      repoPath: null,
      isUndoable: false,
    });
    if (!added.isOk) {
      throw new Error('the note was not saved');
    }
    line = added.value;
    expect((await stored())?.repeatRule).toBe('day@540');
    await store().deleteCapture(target());
    expect(await stored()).toBeNull();
    await store().undoLastOperation();
    expect((await stored())?.repeatRule).toBe('day@540');
  });
});
