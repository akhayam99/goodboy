import { isUnspacedToken } from './isUnspacedToken';

const NEWEST_MEETINGS = 200;

type Params = {
  readonly token: string;
  readonly index: number;
  readonly from: number;
  readonly to: number;
};

type SqlPart = {
  readonly sql: string;
  readonly params: ReadonlyArray<unknown>;
};

const NEWEST = `(
  SELECT id, title_snapshot FROM meetings
  WHERE start_at >= ? AND start_at < ?
  ORDER BY start_at DESC LIMIT ${NEWEST_MEETINGS}
)`;

export const meetingHitsSql = ({ token, index, from, to }: Params): SqlPart => {
  if (!isUnspacedToken({ token })) {
    return {
      sql: `
  SELECT ${index} AS token,
    COALESCE(d.meeting_id, r.meeting_id, c.meeting_id) AS meeting_id,
    CASE WHEN d.segment_id IS NULL THEN 1 ELSE 0 END AS place
  FROM meeting_search
  JOIN meeting_search_docs d ON d.fts_rowid = meeting_search.rowid
  LEFT JOIN meeting_reports r ON r.id = d.report_id
  LEFT JOIN meeting_segments s ON s.id = d.segment_id
  LEFT JOIN meeting_captures c ON c.id = s.capture_id
  WHERE meeting_search MATCH ?`,
      params: [`"${token}"*`],
    };
  }
  return {
    sql: `
  SELECT ${index} AS token, m.id AS meeting_id, 1 AS place
  FROM ${NEWEST} m LEFT JOIN meeting_reports r ON r.meeting_id = m.id
  WHERE instr(lower(m.title_snapshot), ?) > 0
    OR instr(lower(r.summary || r.sections || r.decisions_json || r.actions_json), ?) > 0
  UNION ALL
  SELECT ${index} AS token, m.id AS meeting_id, 0 AS place
  FROM ${NEWEST} m
  JOIN meeting_captures c ON c.meeting_id = m.id
  JOIN meeting_segments s ON s.capture_id = c.id
  WHERE instr(lower(s.text), ?) > 0`,
    params: [from, to, token, token, from, to, token],
  };
};
