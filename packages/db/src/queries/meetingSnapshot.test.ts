import { brandId, type Meeting, type MeetingId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { insertRow } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { ensureMeeting, readMeeting } from './meeting';
import { deleteMeetingWithSnapshot, restoreMeetingSnapshot } from './meetingSnapshot';

const STANDUP: Meeting = {
  id: brandId<MeetingId>({ value: 'mtg-standup' }),
  sourceId: null,
  eventUid: 'standup@northwind.example',
  occurrenceDate: 1000,
  titleSnapshot: 'Standup',
  startAt: 1000,
  endAt: 2000,
  createdAt: 10,
  updatedAt: 10,
};

const TABLES = [
  'meetings',
  'meeting_captures',
  'meeting_segments',
  'meeting_speakers',
  'meeting_reports',
] as const;

type DbParams = {
  readonly db: Database;
};

type TableParams = DbParams & {
  readonly table: string;
};

const seedMeeting = async ({ db }: DbParams): Promise<void> => {
  await db.execute('PRAGMA foreign_keys = ON');
  await ensureMeeting({ db, meeting: STANDUP });
  await insertRow({
    db,
    table: 'meeting_captures',
    row: {
      id: 'cap-1',
      meeting_id: STANDUP.id,
      state: 'stopped',
      started_at: 1000,
      ended_at: 5000,
      created_at: 1000,
      updated_at: 5000,
    },
  });
  for (const [seq, channel, text] of [
    [1, 'mic', 'Is ledger-core ready'],
    [2, 'call', 'Ship it on Friday'],
  ] as const) {
    await insertRow({
      db,
      table: 'meeting_segments',
      row: {
        id: `seg-${seq}`,
        capture_id: 'cap-1',
        seq,
        channel,
        start_ms: seq * 1000,
        end_ms: seq * 1000 + 900,
        text,
        speaker_key: channel === 'call' ? 's1' : null,
        created_at: 1,
        updated_at: 1,
      },
    });
  }
  await insertRow({
    db,
    table: 'meeting_speakers',
    row: {
      id: 'spk-1',
      meeting_id: STANDUP.id,
      speaker_key: 's1',
      name: 'Teo',
      created_at: 1,
      updated_at: 1,
    },
  });
  await insertRow({
    db,
    table: 'meeting_reports',
    row: {
      id: 'rep-1',
      meeting_id: STANDUP.id,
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
    table: 'workspaces',
    row: { id: 'w1', slug: '/tmp/harborline', name: 'Harborline', created_at: 1, updated_at: 1 },
  });
  for (const [id, kind] of [
    ['n1', 'note'],
    ['t1', 'todo'],
  ] as const) {
    await insertRow({
      db,
      table: 'reminders',
      row: {
        id,
        workspace_id: 'w1',
        body: '',
        trigger_kind: 'none',
        meeting_id: STANDUP.id,
        kind,
        text: id,
        created_at: 1,
        updated_at: 1,
      },
    });
  }
};

const countOf = async ({ db, table }: TableParams): Promise<number> => {
  const rows = await db.select<{ readonly n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
  return rows[0]?.n ?? 0;
};

const dumpOf = async ({ db }: DbParams): Promise<Readonly<Record<string, unknown>>> => {
  const dump: Record<string, unknown> = {};
  for (const table of TABLES) {
    dump[table] = await db.select(`SELECT * FROM ${table} ORDER BY id`);
  }
  dump.reminders = await db.select('SELECT id, meeting_id FROM reminders ORDER BY id');
  return dump;
};

describe('deleting a meeting with a snapshot', () => {
  it('removes the meeting and its four child tables, and keeps the reminders unlinked', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeeting({ db });

    const outcome = await deleteMeetingWithSnapshot({ db, meetingId: STANDUP.id });

    expect(outcome.status).toBe('deleted');
    for (const table of TABLES) {
      expect(await countOf({ db, table })).toBe(0);
    }
    expect(await db.select('SELECT id, meeting_id FROM reminders ORDER BY id')).toEqual([
      { id: 'n1', meeting_id: null },
      { id: 't1', meeting_id: null },
    ]);
  });

  it('holds one row set per table and the ids of the reminders it unlinked', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeeting({ db });

    const outcome = await deleteMeetingWithSnapshot({ db, meetingId: STANDUP.id });

    if (outcome.status !== 'deleted') {
      throw new Error('the meeting was not deleted');
    }
    expect(outcome.snapshot.meeting).toMatchObject({ id: STANDUP.id, title_snapshot: 'Standup' });
    expect(outcome.snapshot.captures).toHaveLength(1);
    expect(outcome.snapshot.segments.map((row) => row.text)).toEqual([
      'Is ledger-core ready',
      'Ship it on Friday',
    ]);
    expect(outcome.snapshot.speakers).toHaveLength(1);
    expect(outcome.snapshot.reports).toHaveLength(1);
    expect([...outcome.snapshot.reminderIds].sort()).toEqual(['n1', 't1']);
  });

  it('puts every row back in one transaction and links the reminders again', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeeting({ db });
    const before = await dumpOf({ db });
    const outcome = await deleteMeetingWithSnapshot({ db, meetingId: STANDUP.id });
    if (outcome.status !== 'deleted') {
      throw new Error('the meeting was not deleted');
    }

    const restored = await restoreMeetingSnapshot({ db, snapshot: outcome.snapshot });

    expect(restored).toEqual({ status: 'restored' });
    expect(await dumpOf({ db })).toEqual(before);
    expect(await countOf({ db, table: 'meeting_segments' })).toBe(2);
  });

  it('restores nothing and says conflict when the meeting is already back', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeeting({ db });
    const outcome = await deleteMeetingWithSnapshot({ db, meetingId: STANDUP.id });
    if (outcome.status !== 'deleted') {
      throw new Error('the meeting was not deleted');
    }
    await ensureMeeting({
      db,
      meeting: { ...STANDUP, id: brandId<MeetingId>({ value: 'mtg-again' }) },
    });

    const restored = await restoreMeetingSnapshot({ db, snapshot: outcome.snapshot });

    expect(restored).toEqual({ status: 'conflict' });
    expect(await countOf({ db, table: 'meeting_captures' })).toBe(0);
    expect(await countOf({ db, table: 'meeting_segments' })).toBe(0);
    expect(await readMeeting({ db, meetingId: STANDUP.id })).toBeNull();
  });

  it('leaves a reminder that moved to another meeting where it is', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeeting({ db });
    const outcome = await deleteMeetingWithSnapshot({ db, meetingId: STANDUP.id });
    if (outcome.status !== 'deleted') {
      throw new Error('the meeting was not deleted');
    }
    await ensureMeeting({
      db,
      meeting: {
        ...STANDUP,
        id: brandId<MeetingId>({ value: 'mtg-other' }),
        eventUid: 'other@northwind.example',
      },
    });
    await db.execute("UPDATE reminders SET meeting_id = 'mtg-other' WHERE id = 'n1'");

    await restoreMeetingSnapshot({ db, snapshot: outcome.snapshot });

    expect(await db.select('SELECT id, meeting_id FROM reminders ORDER BY id')).toEqual([
      { id: 'n1', meeting_id: 'mtg-other' },
      { id: 't1', meeting_id: STANDUP.id },
    ]);
  });

  it('refuses a meeting that is being captured and deletes nothing', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeeting({ db });
    await db.execute("UPDATE meeting_captures SET state = 'recording', ended_at = NULL");

    const outcome = await deleteMeetingWithSnapshot({ db, meetingId: STANDUP.id });

    expect(outcome).toEqual({ status: 'busy' });
    expect(await countOf({ db, table: 'meetings' })).toBe(1);
    expect(await countOf({ db, table: 'meeting_segments' })).toBe(2);
  });

  it('says missing for a meeting that is gone', async () => {
    const db = await makeMigratedTestDatabase();

    expect(await deleteMeetingWithSnapshot({ db, meetingId: STANDUP.id })).toEqual({
      status: 'missing',
    });
  });
});
