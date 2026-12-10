import {
  brandId,
  type CalendarSourceId,
  type Meeting,
  type MeetingId,
  type MeetingKey,
} from '@goodboy/types';
import type { Database } from '../client';

type MeetingRow = {
  readonly id: string;
  readonly source_id: string | null;
  readonly event_uid: string;
  readonly occurrence_date: number;
  readonly title_snapshot: string;
  readonly start_at: number;
  readonly end_at: number;
  readonly created_at: number;
  readonly updated_at: number;
};

const COLUMNS = `id, source_id, event_uid, occurrence_date, title_snapshot, start_at, end_at,
       created_at, updated_at`;

type RowParams = {
  readonly row: MeetingRow;
};

const meetingOf = ({ row }: RowParams): Meeting => ({
  id: brandId<MeetingId>({ value: row.id }),
  sourceId: row.source_id === null ? null : brandId<CalendarSourceId>({ value: row.source_id }),
  eventUid: row.event_uid,
  occurrenceDate: row.occurrence_date,
  titleSnapshot: row.title_snapshot,
  startAt: row.start_at,
  endAt: row.end_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

type ReadParams = {
  readonly db: Database;
  readonly meetingId: MeetingId;
};

export const readMeeting = async ({ db, meetingId }: ReadParams): Promise<Meeting | null> => {
  const rows = await db.select<MeetingRow>(`SELECT ${COLUMNS} FROM meetings WHERE id = ?`, [
    meetingId,
  ]);
  return rows[0] === undefined ? null : meetingOf({ row: rows[0] });
};

type ReadByKeyParams = {
  readonly db: Database;
  readonly key: MeetingKey;
};

export const readMeetingByKey = async ({ db, key }: ReadByKeyParams): Promise<Meeting | null> => {
  const rows =
    key.sourceId === null
      ? await db.select<MeetingRow>(
          `SELECT ${COLUMNS} FROM meetings
           WHERE source_id IS NULL AND event_uid = ? AND occurrence_date = ?`,
          [key.eventUid, key.occurrenceDate],
        )
      : await db.select<MeetingRow>(
          `SELECT ${COLUMNS} FROM meetings
           WHERE source_id = ? AND event_uid = ? AND occurrence_date = ?`,
          [key.sourceId, key.eventUid, key.occurrenceDate],
        );
  return rows[0] === undefined ? null : meetingOf({ row: rows[0] });
};

type RangeParams = {
  readonly db: Database;
  readonly from: number;
  readonly to: number;
};

export const listMeetingsInRange = async ({
  db,
  from,
  to,
}: RangeParams): Promise<ReadonlyArray<Meeting>> => {
  const rows = await db.select<MeetingRow>(
    `SELECT ${COLUMNS} FROM meetings
     WHERE start_at < ? AND end_at > ?
     ORDER BY start_at, id`,
    [to, from],
  );
  return rows.map((row) => meetingOf({ row }));
};

type EnsureParams = {
  readonly db: Database;
  readonly meeting: Meeting;
};

const REFRESH_ON_CONFLICT = `DO UPDATE SET
         title_snapshot = excluded.title_snapshot,
         start_at = excluded.start_at,
         end_at = excluded.end_at,
         updated_at = excluded.updated_at`;

export const ensureMeeting = async ({ db, meeting }: EnsureParams): Promise<Meeting> => {
  const conflictTarget =
    meeting.sourceId === null
      ? '(event_uid, occurrence_date) WHERE source_id IS NULL'
      : '(source_id, event_uid, occurrence_date)';
  await db.execute(
    `INSERT INTO meetings
       (id, source_id, event_uid, occurrence_date, title_snapshot, start_at, end_at,
        created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT ${conflictTarget} ${REFRESH_ON_CONFLICT}`,
    [
      meeting.id,
      meeting.sourceId,
      meeting.eventUid,
      meeting.occurrenceDate,
      meeting.titleSnapshot,
      meeting.startAt,
      meeting.endAt,
      meeting.createdAt,
      meeting.updatedAt,
    ],
  );
  const stored = await readMeetingByKey({ db, key: meeting });
  if (stored === null) {
    throw new Error(`meeting ${meeting.eventUid} was not stored`);
  }
  return stored;
};

export const deleteMeeting = async ({ db, meetingId }: ReadParams): Promise<boolean> => {
  const result = await db.execute('DELETE FROM meetings WHERE id = ?', [meetingId]);
  return result.rowsAffected > 0;
};

export const deleteMeetingIfNoCapture = async ({ db, meetingId }: ReadParams): Promise<boolean> => {
  const result = await db.execute(
    `DELETE FROM meetings WHERE id = ?
       AND NOT EXISTS (SELECT 1 FROM meeting_captures c WHERE c.meeting_id = meetings.id)
       AND NOT EXISTS (SELECT 1 FROM meeting_reports r WHERE r.meeting_id = meetings.id)
       AND NOT EXISTS (SELECT 1 FROM reminders n WHERE n.meeting_id = meetings.id)`,
    [meetingId],
  );
  return result.rowsAffected > 0;
};

type EndParams = {
  readonly db: Database;
  readonly meetingId: MeetingId;
  readonly endAt: number;
  readonly now: number;
};

export const closeMeetingEnd = async ({
  db,
  meetingId,
  endAt,
  now,
}: EndParams): Promise<boolean> => {
  const result = await db.execute(
    'UPDATE meetings SET end_at = MAX(start_at, ?), updated_at = ? WHERE id = ?',
    [endAt, now, meetingId],
  );
  return result.rowsAffected > 0;
};

type RekeyParams = {
  readonly db: Database;
  readonly meetingId: MeetingId;
  readonly to: Pick<
    Meeting,
    'sourceId' | 'eventUid' | 'occurrenceDate' | 'titleSnapshot' | 'startAt' | 'endAt'
  >;
  readonly now: number;
};

export type RekeyOutcome =
  | { readonly status: 'rekeyed'; readonly previous: Meeting }
  | { readonly status: 'taken' }
  | { readonly status: 'missing' };

export const rekeyMeeting = async ({
  db,
  meetingId,
  to,
  now,
}: RekeyParams): Promise<RekeyOutcome> => {
  const previous = await readMeeting({ db, meetingId });
  if (previous === null) {
    return { status: 'missing' };
  }
  const holder = await readMeetingByKey({ db, key: to });
  if (holder !== null && holder.id !== meetingId) {
    return { status: 'taken' };
  }
  await db.execute(
    `UPDATE meetings
     SET source_id = ?, event_uid = ?, occurrence_date = ?, title_snapshot = ?,
         start_at = ?, end_at = ?, updated_at = ?
     WHERE id = ?`,
    [
      to.sourceId,
      to.eventUid,
      to.occurrenceDate,
      to.titleSnapshot,
      to.startAt,
      to.endAt,
      now,
      meetingId,
    ],
  );
  return { status: 'rekeyed', previous };
};

type SpanParams = {
  readonly db: Database;
  readonly meetingId: MeetingId;
  readonly startAt: number;
  readonly endAt: number;
  readonly now: number;
};

export const setMeetingSpan = async ({
  db,
  meetingId,
  startAt,
  endAt,
  now,
}: SpanParams): Promise<boolean> => {
  const result = await db.execute(
    'UPDATE meetings SET start_at = ?, end_at = MAX(?, ?), updated_at = ? WHERE id = ?',
    [startAt, startAt, endAt, now, meetingId],
  );
  return result.rowsAffected > 0;
};
