import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { insertRow } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  insertReminderEntry,
  markReminderDone,
  readReminderEntry,
  replaceReminderSchedule,
  replaceReminderWords,
  restoreReminderSnoozes,
  snoozeReminders,
} from './reminder';

const WORKSPACE = brandId<WorkspaceId>({ value: 'w1' });
const LONG_BODY = `${'HB-1200, '.repeat(550)}\n\nLast line  with two spaces`;

type LineParams = {
  readonly id: string;
  readonly patch?: Partial<ReminderEntry>;
};

const lineOf = ({ id, patch = {} }: LineParams): ReminderEntry => ({
  id: brandId<ReminderId>({ value: id }),
  workspaceId: WORKSPACE,
  kind: 'todo',
  text: 'Ask Robin about ledger-core',
  body: '',
  trigger: 'none',
  dueAt: null,
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil: null,
  doneAt: null,
  repeatRule: null,
  createdAt: 10,
  ...patch,
});

const FIRST = lineOf({ id: 'line-1' });
const LATE = lineOf({ id: 'line-2', patch: { kind: 'reminder', trigger: 'time', dueAt: 200 } });
const LATER = lineOf({
  id: 'line-3',
  patch: { kind: 'reminder', trigger: 'time', dueAt: 100, snoozedUntil: 300 },
});

let db: Database;

const stored = ({ id }: Pick<ReminderEntry, 'id'>) =>
  readReminderEntry({ db, workspaceId: WORKSPACE, reminderId: id });

beforeEach(async () => {
  db = await makeMigratedTestDatabase();
  await insertRow({
    db,
    table: 'workspaces',
    row: { id: 'w1', name: 'Harborline', slug: '/tmp/harborline', created_at: 1, updated_at: 1 },
  });
  for (const entry of [FIRST, LATE, LATER]) {
    await insertReminderEntry({ db, entry });
  }
});

describe('replaceReminderWords', () => {
  it('writes a long text whole and reads it back letter by letter', async () => {
    const next = { text: 'Settlement rounding', body: LONG_BODY };
    const isSaved = await replaceReminderWords({
      db,
      workspaceId: WORKSPACE,
      reminderId: FIRST.id,
      updatedAt: 20,
      expected: { text: FIRST.text, body: '' },
      next,
    });

    expect(isSaved).toBe(true);
    expect(await stored(FIRST)).toMatchObject(next);
  });

  it('refuses when another window changed the words first', async () => {
    const isSaved = await replaceReminderWords({
      db,
      workspaceId: WORKSPACE,
      reminderId: FIRST.id,
      updatedAt: 20,
      expected: { text: 'An older text', body: '' },
      next: { text: 'Mine', body: '' },
    });

    expect(isSaved).toBe(false);
    expect((await stored(FIRST))?.text).toBe(FIRST.text);
  });
});

describe('replaceReminderSchedule', () => {
  const next = {
    kind: 'reminder',
    trigger: 'time',
    dueAt: 900,
    snoozedUntil: null,
    repeatRule: null,
  } as const;

  it('gives a line with no date a date, and takes it away again', async () => {
    const params = { db, workspaceId: WORKSPACE, reminderId: FIRST.id, updatedAt: 20 };

    expect(await replaceReminderSchedule({ ...params, expected: FIRST, next })).toBe(true);
    expect(await stored(FIRST)).toMatchObject(next);
    expect(await replaceReminderSchedule({ ...params, expected: next, next: FIRST })).toBe(true);
    expect(await stored(FIRST)).toEqual(FIRST);
  });

  it('writes the rule of a line that repeats, and refuses a rule that changed since', async () => {
    const params = { db, workspaceId: WORKSPACE, reminderId: FIRST.id, updatedAt: 20 };
    const weekly = { ...next, repeatRule: 'week:1@540' };

    expect(await replaceReminderSchedule({ ...params, expected: FIRST, next: weekly })).toBe(true);
    expect(await stored(FIRST)).toMatchObject(weekly);
    expect(await replaceReminderSchedule({ ...params, expected: next, next: FIRST })).toBe(false);
    expect(await stored(FIRST)).toMatchObject(weekly);
  });

  it('reads a stored 0 as not snoozed, and refuses a line that is done or moved', async () => {
    const params = { db, workspaceId: WORKSPACE, updatedAt: 20, next };
    await db.execute('UPDATE reminders SET snoozed_until = 0 WHERE id = ?', [LATE.id]);

    expect(await replaceReminderSchedule({ ...params, reminderId: LATE.id, expected: LATE })).toBe(
      true,
    );
    expect(
      await replaceReminderSchedule({
        ...params,
        reminderId: LATER.id,
        expected: { ...LATER, dueAt: 101 },
      }),
    ).toBe(false);
    await markReminderDone({ db, workspaceId: WORKSPACE, reminderId: LATER.id, doneAt: 30 });
    expect(
      await replaceReminderSchedule({ ...params, reminderId: LATER.id, expected: LATER }),
    ).toBe(false);
  });
});

describe('snoozeReminders', () => {
  it('moves many in one write and gives each its own earlier time back', async () => {
    const many = { db, workspaceId: WORKSPACE, updatedAt: 20 };
    const moved = await snoozeReminders({
      ...many,
      reminderIds: [LATE.id, LATER.id],
      snoozedUntil: 5000,
    });
    expect(moved).toBe(2);

    await db.execute('UPDATE reminders SET snoozed_until = 6000 WHERE id = ?', [LATER.id]);
    const restored = await restoreReminderSnoozes({
      ...many,
      snoozedUntil: 5000,
      earlier: [
        { reminderId: LATE.id, snoozedUntil: null },
        { reminderId: LATER.id, snoozedUntil: 300 },
      ],
    });

    expect(restored).toBe(1);
    expect((await stored(LATE))?.snoozedUntil).toBeNull();
    expect((await stored(LATER))?.snoozedUntil).toBe(6000);
  });

  it('writes nothing for an empty list', async () => {
    const many = { db, workspaceId: WORKSPACE, updatedAt: 20, snoozedUntil: 5000 };

    expect(await snoozeReminders({ ...many, reminderIds: [] })).toBe(0);
    expect(await restoreReminderSnoozes({ ...many, earlier: [] })).toBe(0);
  });
});
