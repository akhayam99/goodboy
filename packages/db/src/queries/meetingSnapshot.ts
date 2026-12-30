import type { MeetingId } from '@goodboy/types';
import type { Database, GuardedStatement, PlainStatement, StatementResult } from '../client';
import { LIVE_CAPTURE_STATES } from '../shared/liveCaptureStates';

export type MeetingSnapshotRow = Readonly<Record<string, unknown>>;

export type MeetingSnapshot = Readonly<{
  meetingId: MeetingId;
  meeting: MeetingSnapshotRow;
  captures: ReadonlyArray<MeetingSnapshotRow>;
  segments: ReadonlyArray<MeetingSnapshotRow>;
  speakers: ReadonlyArray<MeetingSnapshotRow>;
  reports: ReadonlyArray<MeetingSnapshotRow>;
  reminderIds: ReadonlyArray<string>;
  purgeMark: string | null;
}>;

export type DeleteWithSnapshotOutcome =
  | Readonly<{ status: 'deleted'; snapshot: MeetingSnapshot }>
  | Readonly<{ status: 'missing' }>
  | Readonly<{ status: 'busy' }>;

export type RestoreSnapshotOutcome = Readonly<{ status: 'restored' | 'conflict' | 'purged' }>;

export const MEETINGS_PURGE_KEY = 'meetings.transcripts_purge_mark';

type MeetingParams = {
  readonly db: Database;
  readonly meetingId: MeetingId;
};

type SnapshotParams = {
  readonly db: Database;
  readonly snapshot: MeetingSnapshot;
};

type InsertParams = {
  readonly table: string;
  readonly row: MeetingSnapshotRow;
};

type ResultsParams = {
  readonly results: ReadonlyArray<StatementResult>;
  readonly index: number;
};

type MeetingIdParams = {
  readonly meetingId: MeetingId;
};

const COLUMN_NAME = /^[a-z][a-z0-9_]*$/;

const READ_INDEX = {
  meeting: 0,
  captures: 1,
  segments: 2,
  speakers: 3,
  reports: 4,
  reminders: 5,
  purgeMark: 6,
} as const;

const DELETE_ABORT = 'meeting-is-live';
const RESTORE_ABORT = 'meeting-is-back';
const PURGED_ABORT = 'meetings-were-purged';

const NO_LIVE_CAPTURE = `NOT EXISTS (
  SELECT 1 FROM meeting_captures c
  WHERE c.meeting_id = ? AND c.state IN ${LIVE_CAPTURE_STATES}
)`;

type PurgeMarkParams = {
  readonly row: MeetingSnapshotRow | undefined;
};

const rowsAt = ({ results, index }: ResultsParams): ReadonlyArray<MeetingSnapshotRow> =>
  results[index]?.rows ?? [];

const purgeMarkOf = ({ row }: PurgeMarkParams): string | null =>
  typeof row?.value === 'string' ? row.value : null;

const insertStatement = ({ table, row }: InsertParams): PlainStatement => {
  const columns = Object.keys(row);
  if (columns.some((column) => !COLUMN_NAME.test(column))) {
    throw new Error(`a ${table} column has an unreadable name`);
  }
  return {
    sql: `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    params: columns.map((column) => row[column]),
  };
};

const readStatements = ({ meetingId }: MeetingIdParams): ReadonlyArray<PlainStatement> => [
  { sql: 'SELECT * FROM meetings WHERE id = ?', params: [meetingId] },
  { sql: 'SELECT * FROM meeting_captures WHERE meeting_id = ?', params: [meetingId] },
  {
    sql: `SELECT s.* FROM meeting_segments s
          JOIN meeting_captures c ON c.id = s.capture_id
          WHERE c.meeting_id = ?
          ORDER BY c.started_at, c.id, s.seq`,
    params: [meetingId],
  },
  { sql: 'SELECT * FROM meeting_speakers WHERE meeting_id = ?', params: [meetingId] },
  { sql: 'SELECT * FROM meeting_reports WHERE meeting_id = ?', params: [meetingId] },
  { sql: 'SELECT id FROM reminders WHERE meeting_id = ?', params: [meetingId] },
  { sql: 'SELECT value FROM settings WHERE key = ?', params: [MEETINGS_PURGE_KEY] },
];

export const deleteMeetingWithSnapshot = async ({
  db,
  meetingId,
}: MeetingParams): Promise<DeleteWithSnapshotOutcome> => {
  const guardedDelete: GuardedStatement = {
    sql: `DELETE FROM meetings WHERE id = ? AND ${NO_LIVE_CAPTURE}`,
    params: [meetingId, meetingId],
    abortWhen: 'noChanges',
    abortCode: DELETE_ABORT,
  };
  const outcome = await db.transaction({
    statements: [...readStatements({ meetingId }), guardedDelete],
  });
  if (outcome.status === 'aborted') {
    const remaining = await db.select<{ readonly id: string }>(
      'SELECT id FROM meetings WHERE id = ?',
      [meetingId],
    );
    return remaining.length === 0 ? { status: 'missing' } : { status: 'busy' };
  }
  const { results } = outcome;
  const meeting = rowsAt({ results, index: READ_INDEX.meeting })[0];
  if (meeting === undefined) {
    return { status: 'missing' };
  }
  return {
    status: 'deleted',
    snapshot: {
      meetingId,
      meeting,
      captures: rowsAt({ results, index: READ_INDEX.captures }),
      segments: rowsAt({ results, index: READ_INDEX.segments }),
      speakers: rowsAt({ results, index: READ_INDEX.speakers }),
      reports: rowsAt({ results, index: READ_INDEX.reports }),
      reminderIds: rowsAt({ results, index: READ_INDEX.reminders }).flatMap((row) =>
        typeof row.id === 'string' ? [row.id] : [],
      ),
      purgeMark: purgeMarkOf({ row: rowsAt({ results, index: READ_INDEX.purgeMark })[0] }),
    },
  };
};

const sourceIdOf = async ({ db, snapshot }: SnapshotParams): Promise<string | null> => {
  const sourceId = snapshot.meeting.source_id;
  if (typeof sourceId !== 'string') {
    return null;
  }
  const rows = await db.select<{ readonly id: string }>(
    'SELECT id FROM calendar_sources WHERE id = ?',
    [sourceId],
  );
  return rows.length === 0 ? null : sourceId;
};

export const restoreMeetingSnapshot = async ({
  db,
  snapshot,
}: SnapshotParams): Promise<RestoreSnapshotOutcome> => {
  const sourceId = await sourceIdOf({ db, snapshot });
  const meeting: MeetingSnapshotRow = { ...snapshot.meeting, source_id: sourceId };
  const noPurgeSince: GuardedStatement = {
    sql: 'SELECT 1 FROM settings WHERE key = ? AND value IS NOT ?',
    params: [MEETINGS_PURGE_KEY, snapshot.purgeMark],
    abortWhen: 'rows',
    abortCode: PURGED_ABORT,
  };
  const noMeetingYet: GuardedStatement = {
    sql: `SELECT 1 FROM meetings
          WHERE id = ? OR (source_id IS ? AND event_uid = ? AND occurrence_date = ?)`,
    params: [snapshot.meetingId, sourceId, meeting.event_uid, meeting.occurrence_date],
    abortWhen: 'rows',
    abortCode: RESTORE_ABORT,
  };
  const relink: ReadonlyArray<PlainStatement> =
    snapshot.reminderIds.length === 0
      ? []
      : [
          {
            sql: `UPDATE reminders SET meeting_id = ?
                  WHERE meeting_id IS NULL AND id IN (${snapshot.reminderIds.map(() => '?').join(', ')})`,
            params: [snapshot.meetingId, ...snapshot.reminderIds],
          },
        ];
  const outcome = await db.transaction({
    statements: [
      noPurgeSince,
      noMeetingYet,
      insertStatement({ table: 'meetings', row: meeting }),
      ...snapshot.captures.map((row) => insertStatement({ table: 'meeting_captures', row })),
      ...snapshot.segments.map((row) => insertStatement({ table: 'meeting_segments', row })),
      ...snapshot.speakers.map((row) => insertStatement({ table: 'meeting_speakers', row })),
      ...snapshot.reports.map((row) => insertStatement({ table: 'meeting_reports', row })),
      ...relink,
    ],
  });
  if (outcome.status === 'committed') {
    return { status: 'restored' };
  }
  return { status: outcome.abortCode === PURGED_ABORT ? 'purged' : 'conflict' };
};
