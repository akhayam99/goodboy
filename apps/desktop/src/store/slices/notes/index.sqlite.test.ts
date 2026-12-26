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

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteReminder,
  editReminderText,
  insertReminderEntry,
  insertWorkspace,
  readReminderEntry,
} from '@goodboy/db';
import { type ReminderEntry, type WorkspaceId } from '@goodboy/types';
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

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;
let line: ReminderEntry;

type StoredParams = {
  readonly entry?: ReminderEntry;
};

const store = () => useAppStore.getState();

const stored = ({ entry = line }: StoredParams = {}) =>
  readReminderEntry({ db: storySqlite(), workspaceId, reminderId: entry.id });

const editElsewhere = (text: string) =>
  editReminderText({
    db: storySqlite(),
    workspaceId,
    reminderId: line.id,
    text,
    body: '',
    updatedAt: 9,
  });

const shown = () => store().captureEntries.find((entry) => entry.id === line.id);

const failWrites = () => {
  const db = storySqlite();
  const original = db.execute.bind(db);
  return vi.spyOn(db, 'execute').mockImplementation(async (sql, params) => {
    if (sql.includes('reminders')) {
      throw new Error('disk unavailable');
    }
    return original(sql, params);
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.restoreAllMocks();
  localStorage.clear();
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  line = noteEntryOf({ id: `line-${workspaceId}`, workspaceId });
  await insertReminderEntry({ db, entry: line });
  await store().loadCaptureEntries({ workspaceId, doneSince: 0 });
});

describe('a note while it is edited', () => {
  it('saves the first line and the rest, and forgets the edit', async () => {
    store().editNote({ entryId: line.id, full: 'Title\nfirst\n\nsecond' });
    await store().saveNoteEdit({ entryId: line.id });

    expect(await stored()).toMatchObject({ text: 'Title', body: 'first\n\nsecond' });
    expect(shown()).toMatchObject({ text: 'Title', body: 'first\n\nsecond' });
    expect(store().noteEdits).toEqual({});
    expect(localStorage).toHaveLength(0);
  });

  it('keeps what was typed while the save ran, and saves it next', async () => {
    const db = storySqlite();
    const original = db.execute.bind(db);
    vi.spyOn(db, 'execute').mockImplementationOnce(async (sql, params) => {
      store().editNote({ entryId: line.id, full: 'One two' });
      return original(sql, params);
    });
    store().editNote({ entryId: line.id, full: 'One' });
    await store().saveNoteEdit({ entryId: line.id });

    expect(store().noteEdits[line.id]).toMatchObject({ full: 'One two', base: { text: 'One' } });
    await store().saveNoteEdit({ entryId: line.id });
    expect((await stored())?.text).toBe('One two');
  });

  it('keeps the text when the save fails, and saves it on Retry', async () => {
    store().editNote({ entryId: line.id, full: 'Do not lose me' });
    const writes = failWrites();
    await store().saveNoteEdit({ entryId: line.id });

    expect(store().noteEdits[line.id]).toMatchObject({ full: 'Do not lose me', status: 'failed' });
    expect(shown()?.text).toBe(line.text);
    writes.mockRestore();
    await store().saveNoteEdit({ entryId: line.id });
    expect((await stored())?.text).toBe('Do not lose me');
    expect(store().noteEdits).toEqual({});
  });

  it('gives an unsaved edit back after a restart, and saves it', async () => {
    store().editNote({ entryId: line.id, full: 'Typed a moment before the end' });
    useAppStore.setState({ noteEdits: {} });

    store().loadNoteEdit({ entryId: line.id });

    expect(store().noteEdits[line.id]?.full).toBe('Typed a moment before the end');
    await store().saveNoteEdit({ entryId: line.id });
    expect((await stored())?.text).toBe('Typed a moment before the end');
  });
});

describe('two windows on one note', () => {
  it('never writes over the other window, and shows its text', async () => {
    store().editNote({ entryId: line.id, full: 'Mine' });
    await editElsewhere('Theirs');
    await store().saveNoteEdit({ entryId: line.id });

    expect((await stored())?.text).toBe('Theirs');
    expect(shown()?.text).toBe('Theirs');
    expect(store().noteEdits[line.id]).toMatchObject({ full: 'Mine', status: 'changed' });
  });

  it('keeps both: mine becomes a note of its own', async () => {
    store().editNote({ entryId: line.id, full: 'Mine\nwith a body' });
    await editElsewhere('Theirs');
    await store().saveNoteEdit({ entryId: line.id });

    const added = await store().settleNoteEdit({ entryId: line.id, choice: 'keepBoth' });

    expect((await stored())?.text).toBe('Theirs');
    const mine = store().captureEntries.find((entry) => entry.id === added);
    expect(mine).toMatchObject({ text: 'Mine', body: 'with a body' });
    expect(store().noteEdits).toEqual({});
  });

  it('writes mine over the other only when I say so', async () => {
    store().editNote({ entryId: line.id, full: 'Mine' });
    await editElsewhere('Theirs');
    await store().saveNoteEdit({ entryId: line.id });
    await store().settleNoteEdit({ entryId: line.id, choice: 'keepMine' });

    expect((await stored())?.text).toBe('Mine');
    expect(store().noteEdits).toEqual({});
  });

  it('is no conflict when both windows wrote the same words', async () => {
    store().editNote({ entryId: line.id, full: 'Same words' });
    await editElsewhere('Same words');
    await store().saveNoteEdit({ entryId: line.id });

    expect(store().noteEdits).toEqual({});
  });

  it('keeps my text when the other window deleted the note', async () => {
    store().editNote({ entryId: line.id, full: 'Still here' });
    await deleteReminder({ db: storySqlite(), workspaceId, reminderId: line.id });
    await store().saveNoteEdit({ entryId: line.id });

    expect(store().noteEdits[line.id]).toMatchObject({ full: 'Still here', status: 'gone' });
    await store().leaveNote({ entryId: line.id });
    expect(store().noteEdits[line.id]?.full).toBe('Still here');
    const added = await store().settleNoteEdit({ entryId: line.id, choice: 'keepBoth' });
    expect(store().captureEntries.map((entry) => [entry.id, entry.text])).toEqual([
      [added, 'Still here'],
    ]);
  });
});

describe('leaving a note', () => {
  it('saves at once what the pause had not saved yet', async () => {
    store().editNote({ entryId: line.id, full: 'Left early' });
    await store().leaveNote({ entryId: line.id });

    expect((await stored())?.text).toBe('Left early');
  });

  it('deletes an emptied note, and Undo brings its last text back', async () => {
    store().editNote({ entryId: line.id, full: ' \n ' });
    await store().saveNoteEdit({ entryId: line.id });
    expect((await stored())?.text).toBe(line.text);

    await store().leaveNote({ entryId: line.id });
    expect(await stored()).toBeNull();
    expect(await store().undoLastOperation()).toBe(true);
    expect((await stored())?.text).toBe(line.text);
  });
});

describe('the text in the box', () => {
  const draft = {
    text: 'half a thought',
    choice: { day: 5, minutes: 540, isRepeatOff: true, isOff: false },
    savedAt: 5,
  };

  it('is there after a restart, and gone once it is taken away', async () => {
    store().setNoteDraft({ workspaceId, draft });
    useAppStore.setState({ noteDrafts: {} });
    await store().loadNoteDraft({ workspaceId });

    expect(store().noteDrafts[workspaceId]).toEqual(draft);
    store().setNoteDraft({ workspaceId, draft: null });
    await store().loadNoteDraft({ workspaceId });
    expect(store().noteDrafts).toEqual({});
  });

  it('comes back from a window that is no longer open, the newest first', async () => {
    const key = (label: string) => `goodboy:note-draft:v1:${workspaceId}:${label}`;
    localStorage.setItem(key('win-old'), JSON.stringify({ text: 'older', savedAt: 1 }));
    localStorage.setItem(key('win-new'), JSON.stringify({ text: 'newer', savedAt: 2 }));

    await store().loadNoteDraft({ workspaceId });

    expect(store().noteDrafts[workspaceId]?.text).toBe('newer');
    expect(localStorage.getItem(key('win-new'))).toBeNull();
    expect(localStorage.getItem(key('win-old'))).not.toBeNull();
  });

  it('never takes another workspace or a broken entry for a draft', async () => {
    localStorage.setItem('goodboy:note-draft:v1:ws-other:main', JSON.stringify(draft));
    localStorage.setItem(`goodboy:note-draft:v1:${workspaceId}:main`, '{broken');

    await store().loadNoteDraft({ workspaceId });

    expect(store().noteDrafts).toEqual({});
  });
});
