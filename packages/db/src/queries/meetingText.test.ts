import { brandId, type Meeting, type MeetingId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { insertRow } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { deleteMeeting, ensureMeeting } from './meeting';
import { listMeetingTextFacts, readMeetingTranscript } from './meetingText';

const STANDUP: Meeting = {
  id: brandId<MeetingId>({ value: 'mtg-standup' }),
  sourceId: null,
  eventUid: 'standup@northwind.example',
  occurrenceDate: 1000,
  titleSnapshot: 'Standup',
  startAt: 1000,
  endAt: 2000,
  canAskRead: false,
  keepUntil: null,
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
      { meetingId: STANDUP.id, segmentCount: 2, spanMs: 9000, textEndAt: 5000, isLive: false },
    ]);

    await db.execute("UPDATE meeting_captures SET state = 'recording', ended_at = NULL");

    const live = await listMeetingTextFacts({ db });
    expect(live[0]).toMatchObject({ isLive: true, textEndAt: 1000 });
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
});
