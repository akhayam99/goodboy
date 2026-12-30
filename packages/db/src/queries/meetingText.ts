import {
  brandId,
  MEETING_SEGMENT_CHANNELS,
  type MeetingCaptureSpan,
  type MeetingId,
  type MeetingSegmentChannel,
  type MeetingTextFact,
  type MeetingTranscriptLine,
} from '@goodboy/types';
import type { Database } from '../client';
import { LIVE_CAPTURE_STATES } from '../shared/liveCaptureStates';
import { MEETINGS_PURGE_KEY } from './meetingSnapshot';

type FactRow = {
  readonly meeting_id: string;
  readonly segment_count: number;
  readonly span_ms: number;
  readonly is_live: number;
};

type DatabaseParams = {
  readonly db: Database;
};

export const listMeetingTextFacts = async ({
  db,
}: DatabaseParams): Promise<ReadonlyArray<MeetingTextFact>> => {
  const rows = await db.select<FactRow>(
    `SELECT c.meeting_id AS meeting_id,
            COUNT(s.id) AS segment_count,
            COALESCE(MAX(s.end_ms), 0) AS span_ms,
            MAX(CASE WHEN c.state IN ${LIVE_CAPTURE_STATES} THEN 1 ELSE 0 END) AS is_live
     FROM meeting_captures c
     LEFT JOIN meeting_segments s ON s.capture_id = c.id
     GROUP BY c.meeting_id`,
  );
  return rows.map((row) => ({
    meetingId: brandId<MeetingId>({ value: row.meeting_id }),
    segmentCount: row.segment_count,
    spanMs: row.span_ms,
    isLive: row.is_live === 1,
  }));
};

type NoteCountRow = {
  readonly meeting_id: string;
  readonly note_count: number;
};

export type MeetingNoteCount = Readonly<{
  meetingId: MeetingId;
  noteCount: number;
}>;

export const listMeetingNoteCounts = async ({
  db,
}: DatabaseParams): Promise<ReadonlyArray<MeetingNoteCount>> => {
  const rows = await db.select<NoteCountRow>(
    `SELECT meeting_id, COUNT(*) AS note_count
     FROM reminders
     WHERE meeting_id IS NOT NULL AND kind = 'note'
     GROUP BY meeting_id`,
  );
  return rows.map((row) => ({
    meetingId: brandId<MeetingId>({ value: row.meeting_id }),
    noteCount: row.note_count,
  }));
};

type ReportIdRow = {
  readonly meeting_id: string;
};

export const listMeetingIdsWithReport = async ({
  db,
}: DatabaseParams): Promise<ReadonlyArray<MeetingId>> => {
  const rows = await db.select<ReportIdRow>('SELECT meeting_id FROM meeting_reports');
  return rows.map((row) => brandId<MeetingId>({ value: row.meeting_id }));
};

export const listMeetingIdsWithFailedCapture = async ({
  db,
}: DatabaseParams): Promise<ReadonlyArray<MeetingId>> => {
  const rows = await db.select<ReportIdRow>(
    `SELECT DISTINCT meeting_id FROM meeting_captures WHERE state = 'failed'`,
  );
  return rows.map((row) => brandId<MeetingId>({ value: row.meeting_id }));
};

type LineRow = {
  readonly id: string;
  readonly channel: string;
  readonly start_ms: number;
  readonly end_ms: number;
  readonly text: string;
  readonly speaker_key: string | null;
};

type ChannelParams = {
  readonly value: string;
};

const channelOf = ({ value }: ChannelParams): MeetingSegmentChannel | null =>
  MEETING_SEGMENT_CHANNELS.find((channel) => channel === value) ?? null;

type TranscriptParams = DatabaseParams & {
  readonly meetingId: MeetingId;
};

export const readMeetingTranscript = async ({
  db,
  meetingId,
}: TranscriptParams): Promise<ReadonlyArray<MeetingTranscriptLine>> => {
  const rows = await db.select<LineRow>(
    `SELECT s.id AS id, s.channel AS channel, s.start_ms AS start_ms, s.end_ms AS end_ms,
            s.text AS text, s.speaker_key AS speaker_key
     FROM meeting_segments s
     JOIN meeting_captures c ON c.id = s.capture_id
     WHERE c.meeting_id = ?
     ORDER BY c.started_at, c.id, s.start_ms, s.end_ms,
              CASE s.channel WHEN 'mic' THEN 0 ELSE 1 END, s.seq`,
    [meetingId],
  );
  return rows.flatMap((row) => {
    const channel = channelOf({ value: row.channel });
    if (channel === null) {
      return [];
    }
    return [
      {
        id: row.id,
        channel,
        startMs: row.start_ms,
        endMs: row.end_ms,
        text: row.text,
        speakerKey: row.speaker_key,
      },
    ];
  });
};

type LiveRow = {
  readonly is_live: number;
};

export const isMeetingLive = async ({ db, meetingId }: TranscriptParams): Promise<boolean> => {
  const rows = await db.select<LiveRow>(
    `SELECT EXISTS (
       SELECT 1 FROM meeting_captures c
       WHERE c.meeting_id = ? AND c.state IN ${LIVE_CAPTURE_STATES}
     ) AS is_live`,
    [meetingId],
  );
  return rows[0]?.is_live === 1;
};

type SpanRow = {
  readonly started_at: number;
  readonly ended_at: number | null;
};

export const listMeetingCaptureSpans = async ({
  db,
  meetingId,
}: TranscriptParams): Promise<ReadonlyArray<MeetingCaptureSpan>> => {
  const rows = await db.select<SpanRow>(
    `SELECT started_at, ended_at FROM meeting_captures
     WHERE meeting_id = ?
     ORDER BY started_at, id`,
    [meetingId],
  );
  return rows.map((row) => ({ startedAt: row.started_at, endedAt: row.ended_at }));
};

const NO_LIVE_CAPTURE = `NOT EXISTS (
  SELECT 1 FROM meeting_captures c
  WHERE c.meeting_id = meetings.id AND c.state IN ${LIVE_CAPTURE_STATES}
)`;

const HAS_TEXT = `EXISTS (
  SELECT 1 FROM meeting_segments s
  JOIN meeting_captures c ON c.id = s.capture_id
  WHERE c.meeting_id = meetings.id
)`;

export const purgeMeetingTranscripts = async ({ db }: DatabaseParams): Promise<number> => {
  const outcome = await db.transaction({
    statements: [
      {
        sql: `INSERT INTO settings (key, value, updated_at) VALUES (?, '1', ?)
              ON CONFLICT(key) DO UPDATE SET
                value = CAST(CAST(settings.value AS INTEGER) + 1 AS TEXT),
                updated_at = excluded.updated_at`,
        params: [MEETINGS_PURGE_KEY, Date.now()],
      },
      { sql: "INSERT INTO meeting_search (meeting_search, rank) VALUES ('secure-delete', 0)" },
      { sql: 'DELETE FROM meeting_search' },
      { sql: 'DELETE FROM meeting_search_docs' },
      { sql: "INSERT INTO meeting_search (meeting_search) VALUES ('optimize')" },
      { sql: "INSERT INTO meeting_search (meeting_search, rank) VALUES ('secure-delete', 1)" },
      { sql: `DELETE FROM meetings WHERE ${NO_LIVE_CAPTURE} AND ${HAS_TEXT}` },
    ],
  });
  if (outcome.status !== 'committed') {
    throw new Error('the transcripts were not deleted');
  }
  return outcome.results.at(-1)?.rowsAffected ?? 0;
};
