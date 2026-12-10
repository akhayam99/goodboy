import { brandId, type Meeting, type MeetingId } from '@goodboy/types';
import { describe, expect, it, vi } from 'vitest';
import type { Database } from '../client';
import { insertRow } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { deleteMeeting, ensureMeeting } from './meeting';
import { deleteMeetingWithSnapshot, restoreMeetingSnapshot } from './meetingSnapshot';
import {
  listMeetingIdsWithFailedCapture,
  listMeetingIdsWithReport,
  listMeetingNoteCounts,
  listMeetingTextFacts,
  purgeMeetingTranscripts,
  readMeetingTranscript,
} from './meetingText';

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

type SeedParams = {
  readonly db: Database;
};

const seedTranscript = async ({ db }: SeedParams): Promise<void> => {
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
  await insertRow({
    db,
    table: 'meeting_segments',
    row: {
      id: 'seg-2',
      capture_id: 'cap-1',
      seq: 2,
      channel: 'call',
      start_ms: 4000,
      end_ms: 9000,
      text: 'Ship it on Friday',
      speaker_key: 's1',
      created_at: 1,
      updated_at: 1,
    },
  });
  await insertRow({
    db,
    table: 'meeting_segments',
    row: {
      id: 'seg-1',
      capture_id: 'cap-1',
      seq: 1,
      channel: 'mic',
      start_ms: 0,
      end_ms: 3000,
      text: 'Is ledger-core ready',
      speaker_key: null,
      created_at: 1,
      updated_at: 1,
    },
  });
};

describe('meeting text queries', () => {
  it('reads the lines of a meeting in the order they were said', async () => {
    const db = await makeMigratedTestDatabase();
    await seedTranscript({ db });

    const lines = await readMeetingTranscript({ db, meetingId: STANDUP.id });

    expect(lines.map((line) => line.text)).toEqual(['Is ledger-core ready', 'Ship it on Friday']);
    expect(lines[1]).toMatchObject({ channel: 'call', startMs: 4000, speakerKey: 's1' });
  });

  it('counts the lines and the span of a meeting and says whether a capture is live', async () => {
    const db = await makeMigratedTestDatabase();
    await seedTranscript({ db });

    expect(await listMeetingTextFacts({ db })).toEqual([
      { meetingId: STANDUP.id, segmentCount: 2, spanMs: 9000, isLive: false },
    ]);

    await db.execute("UPDATE meeting_captures SET state = 'recording', ended_at = NULL");

    const live = await listMeetingTextFacts({ db });
    expect(live[0]).toMatchObject({ isLive: true });
  });

  it('names the meetings whose capture failed, once each', async () => {
    const db = await makeMigratedTestDatabase();
    await seedTranscript({ db });

    expect(await listMeetingIdsWithFailedCapture({ db })).toEqual([]);

    await db.execute("UPDATE meeting_captures SET state = 'failed'");
    await insertRow({
      db,
      table: 'meeting_captures',
      row: {
        id: 'cap-2',
        meeting_id: STANDUP.id,
        state: 'failed',
        started_at: 6000,
        ended_at: 7000,
        created_at: 6000,
        updated_at: 7000,
      },
    });

    expect(await listMeetingIdsWithFailedCapture({ db })).toEqual([STANDUP.id]);
  });

  it('counts the notes of each meeting and names the meetings that hold a report', async () => {
    const db = await makeMigratedTestDatabase();
    await seedTranscript({ db });
    await insertRow({
      db,
      table: 'workspaces',
      row: { id: 'w1', slug: '/tmp/harborline', name: 'Harborline', created_at: 1, updated_at: 1 },
    });
    const reminder = {
      workspace_id: 'w1',
      body: '',
      trigger_kind: 'none',
      meeting_id: STANDUP.id,
      created_at: 1,
      updated_at: 1,
    };
    await insertRow({
      db,
      table: 'reminders',
      row: { ...reminder, id: 'n1', kind: 'note', text: 'One' },
    });
    await insertRow({
      db,
      table: 'reminders',
      row: { ...reminder, id: 'n2', kind: 'note', text: 'Two' },
    });
    await insertRow({
      db,
      table: 'reminders',
      row: { ...reminder, id: 't1', kind: 'todo', text: 'Do' },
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

    expect(await listMeetingNoteCounts({ db })).toEqual([{ meetingId: STANDUP.id, noteCount: 2 }]);
    expect(await listMeetingIdsWithReport({ db })).toEqual([STANDUP.id]);

    await deleteMeeting({ db, meetingId: STANDUP.id });

    expect(await listMeetingNoteCounts({ db })).toEqual([]);
    expect(await listMeetingIdsWithReport({ db })).toEqual([]);
    expect(await db.select('SELECT id FROM reminders ORDER BY id')).toHaveLength(3);
  });

  it('lists nothing for a meeting that holds notes only, and nothing after a delete', async () => {
    const db = await makeMigratedTestDatabase();
    await seedTranscript({ db });
    await ensureMeeting({
      db,
      meeting: {
        ...STANDUP,
        id: brandId<MeetingId>({ value: 'mtg-notes' }),
        eventUid: 'notes@northwind.example',
      },
    });

    expect((await listMeetingTextFacts({ db })).map((fact) => fact.meetingId)).toEqual([
      STANDUP.id,
    ]);

    await deleteMeeting({ db, meetingId: STANDUP.id });

    expect(await listMeetingTextFacts({ db })).toEqual([]);
    expect(await readMeetingTranscript({ db, meetingId: STANDUP.id })).toEqual([]);
  });

  it('deletes an idle transcript and spares one whose capture is live', async () => {
    const db = await makeMigratedTestDatabase();
    await seedTranscript({ db });
    await db.execute("UPDATE meeting_captures SET state = 'paused'");

    expect(await purgeMeetingTranscripts({ db })).toBe(0);
    expect(await listMeetingTextFacts({ db })).toHaveLength(1);

    await db.execute("UPDATE meeting_captures SET state = 'stopped'");

    expect(await purgeMeetingTranscripts({ db })).toBe(1);
    expect(await listMeetingTextFacts({ db })).toEqual([]);
  });

  it('moves the purge mark in the same write, so an Undo taken before it is refused', async () => {
    const db = await makeMigratedTestDatabase();
    await seedTranscript({ db });
    const outcome = await deleteMeetingWithSnapshot({ db, meetingId: STANDUP.id });
    if (outcome.status !== 'deleted') {
      throw new Error('the meeting was not deleted');
    }

    await purgeMeetingTranscripts({ db });

    expect(await restoreMeetingSnapshot({ db, snapshot: outcome.snapshot })).toEqual({
      status: 'purged',
    });
    expect(await listMeetingTextFacts({ db })).toEqual([]);
  });

  it('leaves the purge mark alone when the purge fails, so an Undo still works', async () => {
    const db = await makeMigratedTestDatabase();
    await seedTranscript({ db });
    const outcome = await deleteMeetingWithSnapshot({ db, meetingId: STANDUP.id });
    if (outcome.status !== 'deleted') {
      throw new Error('the meeting was not deleted');
    }
    const transaction = vi
      .spyOn(db, 'transaction')
      .mockRejectedValueOnce(new Error('disk unavailable'));

    await expect(purgeMeetingTranscripts({ db })).rejects.toThrow('disk unavailable');
    transaction.mockRestore();

    expect(await restoreMeetingSnapshot({ db, snapshot: outcome.snapshot })).toEqual({
      status: 'restored',
    });
    expect(await listMeetingTextFacts({ db })).toHaveLength(1);
  });
});
