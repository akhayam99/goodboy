import type { Database, PlainStatement } from '../client';
import { meetingReportTextSql } from '../shared/meetingReportTextSql';

const NOW = `CAST(unixepoch('subsec') * 1000 AS INTEGER)`;

type FilledSource = {
  readonly name: string;
  readonly link: string;
  readonly from: string;
  readonly meetingId: string;
  readonly title: string;
  readonly body: string;
};

const SOURCES: ReadonlyArray<FilledSource> = [
  {
    name: 'line',
    link: 'segment_id',
    from: 'meeting_segments src JOIN meeting_captures c ON c.id = src.capture_id',
    meetingId: 'c.meeting_id',
    title: `''`,
    body: 'src.text',
  },
  {
    name: 'report',
    link: 'report_id',
    from: 'meeting_reports src',
    meetingId: 'src.meeting_id',
    title: `''`,
    body: meetingReportTextSql({ row: 'src' }),
  },
  {
    name: 'title',
    link: 'meeting_id',
    from: 'meetings src',
    meetingId: 'src.id',
    title: 'src.title_snapshot',
    body: `''`,
  },
];

type StatementParams = {
  readonly source: FilledSource;
  readonly meetingIds: ReadonlyArray<string>;
};

const statementsOf = ({ source, meetingIds }: StatementParams): ReadonlyArray<PlainStatement> => {
  const inBatch = `${source.meetingId} IN (${meetingIds.map(() => '?').join(', ')})`;
  return [
    {
      sql: `INSERT INTO meeting_search_docs (id, fts_rowid, ${source.link}, created_at, updated_at)
            SELECT '${source.name}:' || src.id,
              (SELECT IFNULL(MAX(fts_rowid), 0) FROM meeting_search_docs) + ROW_NUMBER() OVER (ORDER BY src.id),
              src.id, ${NOW}, ${NOW}
            FROM ${source.from}
            WHERE ${inBatch} AND NOT EXISTS (
              SELECT 1 FROM meeting_search_docs known WHERE known.id = '${source.name}:' || src.id
            )`,
      params: meetingIds,
    },
    {
      sql: `INSERT INTO meeting_search (rowid, title, body)
            SELECT doc.fts_rowid, ${source.title}, ${source.body}
            FROM ${source.from}
            JOIN meeting_search_docs doc ON doc.id = '${source.name}:' || src.id
            WHERE ${inBatch} AND NOT EXISTS (
              SELECT 1 FROM meeting_search fts WHERE fts.rowid = doc.fts_rowid
            )`,
      params: meetingIds,
    },
  ];
};

type WaitingRow = {
  readonly id: string;
};

type Params = {
  readonly db: Database;
  readonly batch: number;
};

const untitledOf = ({ db, batch }: Params): Promise<ReadonlyArray<WaitingRow>> =>
  db.select<WaitingRow>(
    `SELECT m.id AS id FROM meetings m
     WHERE NOT EXISTS (SELECT 1 FROM meeting_search_docs d WHERE d.meeting_id = m.id)
     ORDER BY m.start_at DESC, m.id LIMIT ?`,
    [batch],
  );

const withMovedLinesOf = ({ db, batch }: Params): Promise<ReadonlyArray<WaitingRow>> =>
  db.select<WaitingRow>(
    `SELECT DISTINCT c.meeting_id AS id
     FROM meeting_segments s JOIN meeting_captures c ON c.id = s.capture_id
     WHERE NOT EXISTS (SELECT 1 FROM meeting_search_docs d WHERE d.segment_id = s.id)
     LIMIT ?`,
    [batch],
  );

export const fillMeetingSearch = async ({ db, batch }: Params): Promise<boolean> => {
  const untitled = await untitledOf({ db, batch });
  const waiting = untitled.length > 0 ? untitled : await withMovedLinesOf({ db, batch });
  if (waiting.length === 0) {
    return true;
  }
  const meetingIds = waiting.map((row) => row.id);
  const outcome = await db.transaction({
    statements: SOURCES.flatMap((source) => statementsOf({ source, meetingIds })),
  });
  if (outcome.status !== 'committed') {
    throw new Error('the meetings were not made searchable');
  }
  return untitled.length === 0 && waiting.length < batch;
};
