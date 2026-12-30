import { brandId, type MeetingId } from '@goodboy/types';
import type { Database } from '../client';
import { LIVE_CAPTURE_STATES } from '../shared/liveCaptureStates';
import { meetingHitsSql } from '../shared/meetingHitsSql';
import { meetingTokensOf } from '../shared/meetingTokensOf';

const REPORT_CHARS = 24_000;

export type FoundMeeting = Readonly<{
  id: MeetingId;
  title: string;
  startAt: number;
  hasReport: boolean;
  hasTranscript: boolean;
  isLive: boolean;
  isFoundOnlyInTranscript: boolean;
  reportText: string;
}>;

type FoundRow = {
  readonly id: string;
  readonly title: string;
  readonly start_at: number;
  readonly has_report: number;
  readonly has_transcript: number;
  readonly is_live: number;
  readonly hits: number;
  readonly best_place: number | null;
  readonly report_text: string | null;
};

type Params = {
  readonly db: Database;
  readonly query: string;
  readonly from: number;
  readonly to: number;
  readonly limit: number;
};

const HAS_REPORT = 'EXISTS (SELECT 1 FROM meeting_reports r WHERE r.meeting_id = m.id)';
const HAS_TRANSCRIPT = `EXISTS (
  SELECT 1 FROM meeting_captures c JOIN meeting_segments s ON s.capture_id = c.id
  WHERE c.meeting_id = m.id
)`;

const IS_LIVE = `EXISTS (
  SELECT 1 FROM meeting_captures c
  WHERE c.meeting_id = m.id AND c.state IN ${LIVE_CAPTURE_STATES}
)`;

const REPORT_TEXT = `(
  SELECT substr(f.body, 1, ${REPORT_CHARS})
  FROM meeting_reports r
  JOIN meeting_search_docs d ON d.report_id = r.id
  JOIN meeting_search f ON f.rowid = d.fts_rowid
  WHERE r.meeting_id = m.id
)`;

type FoundSqlParams = {
  readonly hits: ReadonlyArray<string>;
};

const foundSql = ({ hits }: FoundSqlParams): string => {
  const found =
    hits.length === 0
      ? 'SELECT id AS meeting_id, 0 AS hits, NULL AS best_place FROM meetings'
      : `SELECT meeting_id, COUNT(DISTINCT token) AS hits, MAX(place) AS best_place
         FROM (${hits.join(' UNION ALL ')})
         GROUP BY meeting_id`;
  return `
    SELECT m.id AS id, m.title_snapshot AS title, m.start_at AS start_at,
      ${HAS_REPORT} AS has_report, ${HAS_TRANSCRIPT} AS has_transcript,
      ${IS_LIVE} AS is_live,
      found.hits AS hits, found.best_place AS best_place, ${REPORT_TEXT} AS report_text
    FROM (${found}) found JOIN meetings m ON m.id = found.meeting_id
    WHERE m.start_at >= ? AND m.start_at < ? AND (${HAS_REPORT} OR ${HAS_TRANSCRIPT})
    ORDER BY found.hits DESC, found.best_place DESC, m.start_at DESC, m.id
    LIMIT ?`;
};

export const searchMeetings = async ({
  db,
  query,
  from,
  to,
  limit,
}: Params): Promise<ReadonlyArray<FoundMeeting>> => {
  const hits = meetingTokensOf({ text: query }).map((token, index) =>
    meetingHitsSql({ token, index, from, to }),
  );
  const rows = await db.select<FoundRow>(foundSql({ hits: hits.map(({ sql }) => sql) }), [
    ...hits.flatMap(({ params }) => params),
    from,
    to,
    limit,
  ]);
  return rows.map((row) => ({
    id: brandId<MeetingId>({ value: row.id }),
    title: row.title,
    startAt: row.start_at,
    hasReport: row.has_report === 1,
    hasTranscript: row.has_transcript === 1,
    isLive: row.is_live === 1,
    isFoundOnlyInTranscript: row.best_place === 0,
    reportText: row.report_text ?? '',
  }));
};
