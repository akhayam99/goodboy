import { describe, expect, it } from 'vitest';
import { brandId, type Meeting, type MeetingId } from '@goodboy/types';
import { insertRow } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import type { Database } from '../client';
import { deleteMeeting, ensureMeeting } from './meeting';
import { moveMeetingReminders, restoreMeetingReminders } from './meetingReminders';

const SOURCE = brandId<MeetingId>({ value: 'mtg-later' });
const TARGET = brandId<MeetingId>({ value: 'mtg-earlier' });

const meetingOf = ({ id, uid }: { readonly id: MeetingId; readonly uid: string }): Meeting => ({
  id,
  sourceId: null,
  eventUid: uid,
  occurrenceDate: 1000,
  titleSnapshot: 'Harborline call',
  startAt: 1000,
  endAt: 2000,
  createdAt: 1,
  updatedAt: 1,
});

type SeedParams = {
  readonly db: Database;
};

const seed = async ({ db }: SeedParams): Promise<void> => {
  await db.execute('PRAGMA foreign_keys = ON');
  await insertRow({
    db,
    table: 'workspaces',
    row: { id: 'w1', slug: '/tmp/harborline', name: 'Harborline', created_at: 1, updated_at: 1 },
  });
  await ensureMeeting({ db, meeting: meetingOf({ id: SOURCE, uid: 'adhoc:discord:1' }) });
  await ensureMeeting({ db, meeting: meetingOf({ id: TARGET, uid: 'adhoc:discord:2' }) });
  for (const [id, kind] of [
    ['r1', 'reminder'],
    ['n1', 'note'],
    ['t1', 'todo'],
  ] as const) {
    await insertRow({
      db,
      table: 'reminders',
      row: {
        id,
        workspace_id: 'w1',
        text: `Follow up ${id}`,
        kind,
        body: '',
        trigger_kind: 'none',
        meeting_id: SOURCE,
        created_at: 1,
        updated_at: 1,
      },
    });
  }
};

const links = async ({ db }: SeedParams) =>
  db.select('SELECT id, meeting_id FROM reminders ORDER BY id');

describe('meeting reminders', () => {
  it('moves every reminder link to the target and puts them back by id', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });

    const ids = await moveMeetingReminders({ db, fromMeetingId: SOURCE, toMeetingId: TARGET });

    expect(ids).toEqual(['n1', 'r1', 't1']);
    expect(await links({ db })).toEqual([
      { id: 'n1', meeting_id: TARGET },
      { id: 'r1', meeting_id: TARGET },
      { id: 't1', meeting_id: TARGET },
    ]);

    await restoreMeetingReminders({
      db,
      fromMeetingId: TARGET,
      toMeetingId: SOURCE,
      reminderIds: ids,
    });

    expect(await links({ db })).toEqual([
      { id: 'n1', meeting_id: SOURCE },
      { id: 'r1', meeting_id: SOURCE },
      { id: 't1', meeting_id: SOURCE },
    ]);
  });

  it('keeps the links when the emptied source is deleted afterwards', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await moveMeetingReminders({ db, fromMeetingId: SOURCE, toMeetingId: TARGET });

    await deleteMeeting({ db, meetingId: SOURCE });

    expect(await links({ db })).toEqual([
      { id: 'n1', meeting_id: TARGET },
      { id: 'r1', meeting_id: TARGET },
      { id: 't1', meeting_id: TARGET },
    ]);
  });

  it('leaves a reminder alone that was linked somewhere else since', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    const ids = await moveMeetingReminders({ db, fromMeetingId: SOURCE, toMeetingId: TARGET });
    await db.execute("UPDATE reminders SET meeting_id = NULL WHERE id = 'n1'");

    await restoreMeetingReminders({
      db,
      fromMeetingId: TARGET,
      toMeetingId: SOURCE,
      reminderIds: ids,
    });

    expect(await links({ db })).toEqual([
      { id: 'n1', meeting_id: null },
      { id: 'r1', meeting_id: SOURCE },
      { id: 't1', meeting_id: SOURCE },
    ]);
  });
});
