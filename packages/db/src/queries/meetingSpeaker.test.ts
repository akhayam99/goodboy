import {
  brandId,
  type Meeting,
  type MeetingId,
  type MeetingSpeaker,
  type MeetingSpeakerId,
} from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { deleteMeeting, ensureMeeting } from './meeting';
import { clearMeetingSpeaker, listMeetingSpeakers, nameMeetingSpeaker } from './meetingSpeaker';

const MEETING_ID = brandId<MeetingId>({ value: 'mtg-sync' });
const OTHER_MEETING_ID = brandId<MeetingId>({ value: 'mtg-review' });

const MEETING: Meeting = {
  id: MEETING_ID,
  sourceId: null,
  eventUid: 'sync@acme.example',
  occurrenceDate: 1000,
  titleSnapshot: 'Sync with Acme',
  startAt: 1000,
  endAt: 2000,
  canAskRead: false,
  keepUntil: null,
  createdAt: 1,
  updatedAt: 1,
};

const TEO: MeetingSpeaker = {
  id: brandId<MeetingSpeakerId>({ value: 'spk-1' }),
  meetingId: MEETING_ID,
  speakerKey: 'a',
  name: 'Teo',
  createdAt: 10,
  updatedAt: 10,
};

describe('meeting speaker queries', () => {
  it('names a speaker key once per meeting and renames it in place', async () => {
    const db = await makeMigratedTestDatabase();
    await ensureMeeting({ db, meeting: MEETING });
    await ensureMeeting({
      db,
      meeting: { ...MEETING, id: OTHER_MEETING_ID, eventUid: 'review@acme.example' },
    });

    await nameMeetingSpeaker({ db, speaker: TEO });
    await nameMeetingSpeaker({
      db,
      speaker: {
        ...TEO,
        id: brandId<MeetingSpeakerId>({ value: 'spk-2' }),
        name: 'Teo from Northwind',
        updatedAt: 20,
      },
    });
    await nameMeetingSpeaker({
      db,
      speaker: {
        ...TEO,
        id: brandId<MeetingSpeakerId>({ value: 'spk-3' }),
        meetingId: OTHER_MEETING_ID,
        name: 'Ines',
      },
    });

    expect(await listMeetingSpeakers({ db, meetingId: MEETING_ID })).toEqual([
      { ...TEO, name: 'Teo from Northwind', updatedAt: 20 },
    ]);
    expect(
      (await listMeetingSpeakers({ db, meetingId: OTHER_MEETING_ID })).map(
        (speaker) => speaker.name,
      ),
    ).toEqual(['Ines']);
  });

  it('keeps a key that looks like an object property as plain data', async () => {
    const db = await makeMigratedTestDatabase();
    await ensureMeeting({ db, meeting: MEETING });

    await nameMeetingSpeaker({ db, speaker: { ...TEO, speakerKey: '__proto__' } });

    expect(
      (await listMeetingSpeakers({ db, meetingId: MEETING_ID })).map(
        (speaker) => speaker.speakerKey,
      ),
    ).toEqual(['__proto__']);
  });

  it('clears one key, and all of them with the meeting', async () => {
    const db = await makeMigratedTestDatabase();
    await db.execute('PRAGMA foreign_keys = ON');
    await ensureMeeting({ db, meeting: MEETING });
    await nameMeetingSpeaker({ db, speaker: TEO });

    expect(await clearMeetingSpeaker({ db, meetingId: MEETING_ID, speakerKey: 'a' })).toBe(true);
    expect(await clearMeetingSpeaker({ db, meetingId: MEETING_ID, speakerKey: 'a' })).toBe(false);
    await nameMeetingSpeaker({ db, speaker: TEO });
    await deleteMeeting({ db, meetingId: MEETING_ID });

    expect(await listMeetingSpeakers({ db, meetingId: MEETING_ID })).toEqual([]);
  });
});
