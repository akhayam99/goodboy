import {
  brandId,
  type CalendarSourceId,
  type Meeting,
  type MeetingId,
  type MeetingKey,
} from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { insertRow } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  closeMeetingEnd,
  deleteMeeting,
  deleteMeetingIfNoCapture,
  ensureMeeting,
  listMeetingsInRange,
  readMeeting,
  readMeetingByKey,
  rekeyMeeting,
  setMeetingSpan,
} from './meeting';

const SOURCE = brandId<CalendarSourceId>({ value: 'src-1' });
const OTHER_SOURCE = brandId<CalendarSourceId>({ value: 'src-2' });

const STANDUP: Meeting = {
  id: brandId<MeetingId>({ value: 'mtg-standup' }),
  sourceId: SOURCE,
  eventUid: 'standup@northwind.example',
  occurrenceDate: 1000,
  titleSnapshot: 'Standup',
  startAt: 1000,
  endAt: 2000,
  createdAt: 10,
  updatedAt: 10,
};

type DatabaseParams = {
  readonly db: Database;
};

const seedSources = async ({ db }: DatabaseParams): Promise<void> => {
  await db.execute('PRAGMA foreign_keys = ON');
  await insertRow({
    db,
    table: 'calendar_sources',
    row: {
      id: SOURCE,
      kind: 'ics',
      label: 'Northwind team',
      host: 'calendar.northwind.example',
      created_at: 1,
      updated_at: 1,
    },
  });
  await insertRow({
    db,
    table: 'calendar_sources',
    row: {
      id: OTHER_SOURCE,
      kind: 'ics',
      label: 'Acme team',
      host: 'calendar.acme.example',
      created_at: 1,
      updated_at: 1,
    },
  });
};

const keyOf = ({ meeting }: { readonly meeting: Meeting }): MeetingKey => meeting;

describe('meeting queries', () => {
  it('stores a meeting once for its source, event and occurrence and refreshes its title and times', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSources({ db });

    const first = await ensureMeeting({ db, meeting: STANDUP });
    const moved = await ensureMeeting({
      db,
      meeting: {
        ...STANDUP,
        id: brandId<MeetingId>({ value: 'mtg-other-id' }),
        titleSnapshot: 'Standup moved',
        startAt: 3000,
        endAt: 4000,
        updatedAt: 20,
      },
    });

    expect(first).toEqual(STANDUP);
    expect(moved).toEqual({
      ...STANDUP,
      titleSnapshot: 'Standup moved',
      startAt: 3000,
      endAt: 4000,
      updatedAt: 20,
    });
    expect(await db.select('SELECT id FROM meetings')).toEqual([{ id: 'mtg-standup' }]);
  });

  it('gives a moved occurrence of the same event its own row and one row per source', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSources({ db });
    await ensureMeeting({ db, meeting: STANDUP });

    await ensureMeeting({
      db,
      meeting: {
        ...STANDUP,
        id: brandId<MeetingId>({ value: 'mtg-next' }),
        occurrenceDate: 9000,
        startAt: 9000,
        endAt: 9500,
      },
    });
    await ensureMeeting({
      db,
      meeting: {
        ...STANDUP,
        id: brandId<MeetingId>({ value: 'mtg-acme' }),
        sourceId: OTHER_SOURCE,
      },
    });

    expect(await db.select('SELECT id FROM meetings ORDER BY id')).toEqual([
      { id: 'mtg-acme' },
      { id: 'mtg-next' },
      { id: 'mtg-standup' },
    ]);
  });

  it('keeps one unbound meeting per event and occurrence and reads it back by its key', async () => {
    const db = await makeMigratedTestDatabase();
    const unbound: Meeting = { ...STANDUP, sourceId: null };

    await ensureMeeting({ db, meeting: unbound });
    await ensureMeeting({
      db,
      meeting: { ...unbound, id: brandId<MeetingId>({ value: 'mtg-again' }), startAt: 1500 },
    });

    expect(await db.select('SELECT id, start_at FROM meetings')).toEqual([
      { id: 'mtg-standup', start_at: 1500 },
    ]);
    expect(await readMeetingByKey({ db, key: keyOf({ meeting: unbound }) })).toEqual({
      ...unbound,
      startAt: 1500,
    });
    expect(
      await readMeetingByKey({ db, key: { ...keyOf({ meeting: unbound }), sourceId: SOURCE } }),
    ).toBeNull();
  });

  it('lists the meetings that overlap a range, earliest first', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSources({ db });
    await ensureMeeting({ db, meeting: STANDUP });
    await ensureMeeting({
      db,
      meeting: {
        ...STANDUP,
        id: brandId<MeetingId>({ value: 'mtg-early' }),
        occurrenceDate: 1,
        startAt: 100,
        endAt: 200,
      },
    });

    expect(
      (await listMeetingsInRange({ db, from: 0, to: 5000 })).map((meeting) => meeting.id),
    ).toEqual(['mtg-early', 'mtg-standup']);
    expect(
      (await listMeetingsInRange({ db, from: 2000, to: 5000 })).map((meeting) => meeting.id),
    ).toEqual([]);
    expect(
      (await listMeetingsInRange({ db, from: 1999, to: 5000 })).map((meeting) => meeting.id),
    ).toEqual(['mtg-standup']);
  });

  it('keeps a meeting when its calendar source is disconnected and deletes it on request', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSources({ db });
    await ensureMeeting({ db, meeting: STANDUP });

    await db.execute("DELETE FROM calendar_sources WHERE id = 'src-1'");

    expect(await readMeeting({ db, meetingId: STANDUP.id })).toEqual({
      ...STANDUP,
      sourceId: null,
    });
    expect(await deleteMeeting({ db, meetingId: STANDUP.id })).toBe(true);
    expect(await deleteMeeting({ db, meetingId: STANDUP.id })).toBe(false);
    expect(await readMeeting({ db, meetingId: STANDUP.id })).toBeNull();
  });

  it('deletes a meeting that never had a capture and keeps one that did', async () => {
    const db = await makeMigratedTestDatabase();
    await db.execute('PRAGMA foreign_keys = ON');
    const adhoc: Meeting = { ...STANDUP, sourceId: null, eventUid: 'adhoc:slack:1:1000' };
    const kept: Meeting = {
      ...STANDUP,
      id: brandId<MeetingId>({ value: 'mtg-kept' }),
      sourceId: null,
      eventUid: 'adhoc:slack:2:2000',
    };
    await ensureMeeting({ db, meeting: adhoc });
    await ensureMeeting({ db, meeting: kept });
    await insertRow({
      db,
      table: 'meeting_captures',
      row: {
        id: 'cap-1',
        meeting_id: kept.id,
        state: 'failed',
        started_at: 1000,
        created_at: 1000,
        updated_at: 1000,
      },
    });

    expect(await deleteMeetingIfNoCapture({ db, meetingId: adhoc.id })).toBe(true);
    expect(await deleteMeetingIfNoCapture({ db, meetingId: adhoc.id })).toBe(false);
    expect(await deleteMeetingIfNoCapture({ db, meetingId: kept.id })).toBe(false);
    expect(await db.select('SELECT id FROM meetings')).toEqual([{ id: 'mtg-kept' }]);
    expect(await db.select('SELECT id FROM meeting_captures')).toEqual([{ id: 'cap-1' }]);
  });

  it('keeps a meeting that gained a report or a linked note after the last check', async () => {
    const db = await makeMigratedTestDatabase();
    await db.execute('PRAGMA foreign_keys = ON');
    await insertRow({
      db,
      table: 'workspaces',
      row: { id: 'w1', slug: '/tmp/harborline', name: 'Harborline', created_at: 1, updated_at: 1 },
    });
    const withReport: Meeting = {
      ...STANDUP,
      id: brandId<MeetingId>({ value: 'mtg-report' }),
      sourceId: null,
      eventUid: 'adhoc:slack:3:3000',
    };
    const withNote: Meeting = {
      ...STANDUP,
      id: brandId<MeetingId>({ value: 'mtg-note' }),
      sourceId: null,
      eventUid: 'adhoc:slack:4:4000',
    };
    await ensureMeeting({ db, meeting: withReport });
    await ensureMeeting({ db, meeting: withNote });
    await insertRow({
      db,
      table: 'meeting_reports',
      row: {
        id: 'rep-1',
        meeting_id: withReport.id,
        provider: 'claude',
        model: 'sonnet',
        words_sent: 40,
        summary: 'Shipped',
        decisions_json: '[]',
        actions_json: '[]',
        created_at: 1,
        updated_at: 1,
      },
    });
    await insertRow({
      db,
      table: 'reminders',
      row: {
        id: 'n1',
        workspace_id: 'w1',
        text: 'Ask Northwind',
        kind: 'note',
        body: '',
        trigger_kind: 'none',
        meeting_id: withNote.id,
        created_at: 1,
        updated_at: 1,
      },
    });

    expect(await deleteMeetingIfNoCapture({ db, meetingId: withReport.id })).toBe(false);
    expect(await deleteMeetingIfNoCapture({ db, meetingId: withNote.id })).toBe(false);
    expect(await db.select('SELECT id FROM meeting_reports')).toEqual([{ id: 'rep-1' }]);
    expect(await db.select('SELECT id, meeting_id FROM reminders')).toEqual([
      { id: 'n1', meeting_id: 'mtg-note' },
    ]);
  });

  it('writes the real end of a meeting and never puts it before the start', async () => {
    const db = await makeMigratedTestDatabase();
    const adhoc: Meeting = { ...STANDUP, sourceId: null, eventUid: 'adhoc:slack:1:1000' };
    await ensureMeeting({ db, meeting: adhoc });

    expect(await closeMeetingEnd({ db, meetingId: adhoc.id, endAt: 1800, now: 30 })).toBe(true);
    expect((await readMeeting({ db, meetingId: adhoc.id }))?.endAt).toBe(1800);
    await closeMeetingEnd({ db, meetingId: adhoc.id, endAt: 500, now: 31 });
    expect((await readMeeting({ db, meetingId: adhoc.id }))?.endAt).toBe(1000);
    expect(
      await closeMeetingEnd({
        db,
        meetingId: brandId<MeetingId>({ value: 'gone' }),
        endAt: 9,
        now: 1,
      }),
    ).toBe(false);
  });
  it('moves a meeting onto another key and moves it back with what it returned', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSources({ db });
    const call: Meeting = {
      ...STANDUP,
      id: brandId<MeetingId>({ value: 'mtg-call' }),
      sourceId: null,
      eventUid: 'adhoc:discord:1',
      titleSnapshot: 'Discord call',
      startAt: 1100,
      endAt: 1900,
    };
    await ensureMeeting({ db, meeting: call });

    const attached = await rekeyMeeting({ db, meetingId: call.id, to: STANDUP, now: 50 });
    expect(attached).toEqual({ status: 'rekeyed', previous: call });
    expect(await readMeeting({ db, meetingId: call.id })).toEqual({
      ...STANDUP,
      id: call.id,
      updatedAt: 50,
    });

    if (attached.status !== 'rekeyed') {
      throw new Error('expected a rekeyed outcome');
    }
    await rekeyMeeting({ db, meetingId: call.id, to: attached.previous, now: 60 });
    expect(await readMeeting({ db, meetingId: call.id })).toEqual({ ...call, updatedAt: 60 });
  });

  it('refuses to move a meeting onto a key another meeting holds', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSources({ db });
    await ensureMeeting({ db, meeting: STANDUP });
    const call: Meeting = {
      ...STANDUP,
      id: brandId<MeetingId>({ value: 'mtg-call' }),
      sourceId: null,
      eventUid: 'adhoc:discord:1',
    };
    await ensureMeeting({ db, meeting: call });

    expect(await rekeyMeeting({ db, meetingId: call.id, to: STANDUP, now: 50 })).toEqual({
      status: 'taken',
    });
    expect(await readMeeting({ db, meetingId: call.id })).toEqual(call);
    expect(
      await rekeyMeeting({
        db,
        meetingId: brandId<MeetingId>({ value: 'nope' }),
        to: STANDUP,
        now: 50,
      }),
    ).toEqual({ status: 'missing' });
  });

  it('sets the whole span of a meeting and never ends before it starts', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSources({ db });
    await ensureMeeting({ db, meeting: STANDUP });

    expect(
      await setMeetingSpan({ db, meetingId: STANDUP.id, startAt: 500, endAt: 3000, now: 70 }),
    ).toBe(true);
    expect(await readMeeting({ db, meetingId: STANDUP.id })).toEqual({
      ...STANDUP,
      startAt: 500,
      endAt: 3000,
      updatedAt: 70,
    });
    await setMeetingSpan({ db, meetingId: STANDUP.id, startAt: 800, endAt: 100, now: 71 });
    expect((await readMeeting({ db, meetingId: STANDUP.id }))?.endAt).toBe(800);
    expect(
      await setMeetingSpan({
        db,
        meetingId: brandId<MeetingId>({ value: 'nope' }),
        startAt: 1,
        endAt: 2,
        now: 1,
      }),
    ).toBe(false);
  });
});
