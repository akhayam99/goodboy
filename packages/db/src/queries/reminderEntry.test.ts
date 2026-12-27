import {
  brandId,
  type MeetingId,
  type Reminder,
  type ReminderEntry,
  type ReminderId,
  type WorkspaceId,
} from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { insertRow } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  deleteReminder,
  editReminderText,
  fireReminder,
  insertReminder,
  insertReminderEntry,
  listReminderEntries,
  listReminderEntriesOfMeeting,
  listReminders,
  markReminderDone,
  readReminder,
  readReminderEntry,
} from './reminder';

const WORKSPACE = brandId<WorkspaceId>({ value: 'w1' });
const OTHER_WORKSPACE = brandId<WorkspaceId>({ value: 'w2' });
const MEETING_ID = brandId<MeetingId>({ value: 'mtg-sync' });

const PING: Reminder = {
  id: brandId<ReminderId>({ value: 'rem-ping' }),
  workspaceId: WORKSPACE,
  text: 'Ping Teo about notify-relay',
  trigger: 'time',
  dueAt: 200,
  target: null,
  snoozedUntil: null,
  doneAt: null,
  createdAt: 10,
};

const TODO: ReminderEntry = {
  id: brandId<ReminderId>({ value: 'todo-1' }),
  workspaceId: WORKSPACE,
  kind: 'todo',
  text: 'Send the notes to Teo',
  body: '',
  trigger: 'none',
  dueAt: null,
  offsetMs: 90000,
  target: null,
  meetingId: MEETING_ID,
  repoPath: '/tmp/ledger-core',
  snoozedUntil: null,
  doneAt: null,
  repeatRule: null,
  createdAt: 20,
};

const NOTE: ReminderEntry = {
  ...TODO,
  id: brandId<ReminderId>({ value: 'note-1' }),
  kind: 'note',
  text: 'Decision on payments-api',
  body: 'Ship on Friday, roll back on Monday if the error rate climbs.',
  offsetMs: 30000,
  repoPath: null,
  createdAt: 30,
};

type DatabaseParams = {
  readonly db: Database;
};

const seed = async ({ db }: DatabaseParams): Promise<void> => {
  await db.execute('PRAGMA foreign_keys = ON');
  await insertRow({
    db,
    table: 'workspaces',
    row: {
      id: WORKSPACE,
      slug: '/tmp/harborline',
      name: 'Harborline',
      created_at: 1,
      updated_at: 1,
    },
  });
  await insertRow({
    db,
    table: 'workspaces',
    row: {
      id: OTHER_WORKSPACE,
      slug: '/tmp/cascadia',
      name: 'Cascadia',
      created_at: 1,
      updated_at: 1,
    },
  });
  await insertRow({
    db,
    table: 'meetings',
    row: {
      id: MEETING_ID,
      event_uid: 'sync@acme.example',
      occurrence_date: 1000,
      title_snapshot: 'Sync with Acme',
      start_at: 1000,
      end_at: 2000,
      created_at: 1,
      updated_at: 1,
    },
  });
};

describe('reminder entry queries', () => {
  it('stores to dos and notes with their meeting, offset and repository', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });

    await insertReminderEntry({ db, entry: TODO });
    await insertReminderEntry({ db, entry: NOTE });

    expect(
      await listReminderEntries({
        db,
        workspaceId: WORKSPACE,
        kinds: ['todo', 'note'],
        doneSince: 0,
      }),
    ).toEqual([TODO, NOTE]);
    expect(await listReminderEntriesOfMeeting({ db, meetingId: MEETING_ID })).toEqual([NOTE, TODO]);
    expect(await readReminderEntry({ db, workspaceId: WORKSPACE, reminderId: NOTE.id })).toEqual(
      NOTE,
    );
    expect(
      await readReminderEntry({ db, workspaceId: OTHER_WORKSPACE, reminderId: NOTE.id }),
    ).toBeNull();
  });

  it('lists only the kinds it is asked for, and none for an empty list', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await insertReminder({ db, reminder: PING });
    await insertReminderEntry({ db, entry: TODO });

    expect(
      (
        await listReminderEntries({ db, workspaceId: WORKSPACE, kinds: ['todo'], doneSince: 0 })
      ).map((entry) => entry.id),
    ).toEqual(['todo-1']);
    expect(
      (
        await listReminderEntries({
          db,
          workspaceId: WORKSPACE,
          kinds: ['reminder', 'todo'],
          doneSince: 0,
        })
      ).map((entry) => entry.id),
    ).toEqual(['rem-ping', 'todo-1']);
    expect(
      await listReminderEntries({ db, workspaceId: WORKSPACE, kinds: [], doneSince: 0 }),
    ).toEqual([]);
  });

  it('keeps to dos and notes out of the reminders the calendar fires', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await insertReminder({ db, reminder: PING });
    await insertReminderEntry({ db, entry: TODO });
    await insertReminderEntry({ db, entry: { ...NOTE, trigger: 'time', dueAt: 50 } });

    expect(await listReminders({ db, workspaceId: WORKSPACE, doneSince: 0 })).toEqual([PING]);
    expect(await readReminder({ db, workspaceId: WORKSPACE, reminderId: TODO.id })).toBeNull();
    expect(
      await fireReminder({ db, workspaceId: WORKSPACE, reminderId: TODO.id, firedAt: 400 }),
    ).toBe(false);
  });

  it('edits the text and body of the entry it names in its workspace only', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await insertReminderEntry({ db, entry: NOTE });

    expect(
      await editReminderText({
        db,
        workspaceId: OTHER_WORKSPACE,
        reminderId: NOTE.id,
        text: 'Wrong place',
        body: '',
        updatedAt: 40,
      }),
    ).toBe(false);
    expect(
      await editReminderText({
        db,
        workspaceId: WORKSPACE,
        reminderId: NOTE.id,
        text: 'Decision on notify-relay',
        body: 'Ship on Monday.',
        updatedAt: 40,
      }),
    ).toBe(true);
    await expect(
      editReminderText({
        db,
        workspaceId: WORKSPACE,
        reminderId: NOTE.id,
        text: '   ',
        body: '',
        updatedAt: 50,
      }),
    ).rejects.toThrow();

    expect(await readReminderEntry({ db, workspaceId: WORKSPACE, reminderId: NOTE.id })).toEqual({
      ...NOTE,
      text: 'Decision on notify-relay',
      body: 'Ship on Monday.',
    });
  });

  it('marks a to do done through the shared done query and deletes it once', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await insertReminderEntry({ db, entry: TODO });

    expect(
      await markReminderDone({ db, workspaceId: WORKSPACE, reminderId: TODO.id, doneAt: 300 }),
    ).toBe(true);
    expect(await deleteReminder({ db, workspaceId: OTHER_WORKSPACE, reminderId: TODO.id })).toBe(
      false,
    );
    expect(await deleteReminder({ db, workspaceId: WORKSPACE, reminderId: TODO.id })).toBe(true);
    expect(await deleteReminder({ db, workspaceId: WORKSPACE, reminderId: TODO.id })).toBe(false);

    expect(await readReminderEntry({ db, workspaceId: WORKSPACE, reminderId: TODO.id })).toBeNull();
  });

  it('keeps the entry and clears its meeting link when the meeting is deleted', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await insertReminderEntry({ db, entry: NOTE });

    await db.execute('DELETE FROM meetings WHERE id = ?', [MEETING_ID]);

    expect(await readReminderEntry({ db, workspaceId: WORKSPACE, reminderId: NOTE.id })).toEqual({
      ...NOTE,
      meetingId: null,
    });
  });
});
