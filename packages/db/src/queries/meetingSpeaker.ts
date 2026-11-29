import {
  brandId,
  type MeetingId,
  type MeetingSpeaker,
  type MeetingSpeakerId,
} from '@goodboy/types';
import type { Database } from '../client';

type SpeakerRow = {
  readonly id: string;
  readonly meeting_id: string;
  readonly speaker_key: string;
  readonly name: string;
  readonly created_at: number;
  readonly updated_at: number;
};

type ListParams = {
  readonly db: Database;
  readonly meetingId: MeetingId;
};

export const listMeetingSpeakers = async ({
  db,
  meetingId,
}: ListParams): Promise<ReadonlyArray<MeetingSpeaker>> => {
  const rows = await db.select<SpeakerRow>(
    `SELECT id, meeting_id, speaker_key, name, created_at, updated_at
     FROM meeting_speakers WHERE meeting_id = ? ORDER BY speaker_key`,
    [meetingId],
  );
  return rows.map((row) => ({
    id: brandId<MeetingSpeakerId>({ value: row.id }),
    meetingId: brandId<MeetingId>({ value: row.meeting_id }),
    speakerKey: row.speaker_key,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
};

type NameParams = {
  readonly db: Database;
  readonly speaker: MeetingSpeaker;
};

export const nameMeetingSpeaker = async ({ db, speaker }: NameParams): Promise<void> => {
  await db.execute(
    `INSERT INTO meeting_speakers (id, meeting_id, speaker_key, name, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (meeting_id, speaker_key) DO UPDATE SET
       name = excluded.name,
       updated_at = excluded.updated_at`,
    [
      speaker.id,
      speaker.meetingId,
      speaker.speakerKey,
      speaker.name,
      speaker.createdAt,
      speaker.updatedAt,
    ],
  );
};

type ClearParams = {
  readonly db: Database;
  readonly meetingId: MeetingId;
  readonly speakerKey: string;
};

export const clearMeetingSpeaker = async ({
  db,
  meetingId,
  speakerKey,
}: ClearParams): Promise<boolean> => {
  const result = await db.execute(
    'DELETE FROM meeting_speakers WHERE meeting_id = ? AND speaker_key = ?',
    [meetingId, speakerKey],
  );
  return result.rowsAffected > 0;
};
