import { meetingReportTextSql } from '../shared/meetingReportTextSql';

const NOW = `CAST(unixepoch('subsec') * 1000 AS INTEGER)`;

type SearchedSource = {
  readonly name: string;
  readonly table: string;
  readonly link: 'meeting_id' | 'report_id' | 'segment_id';
  readonly watched: string;
  readonly updatedWhen: string;
  readonly title: string;
  readonly body: string;
};

type SourceParams = {
  readonly source: SearchedSource;
};

const writeDoc = ({ source }: SourceParams): string => `
  INSERT INTO meeting_search_docs (id, fts_rowid, ${source.link}, created_at, updated_at)
  SELECT '${source.name}:' || NEW.id, (SELECT IFNULL(MAX(fts_rowid), 0) + 1 FROM meeting_search_docs),
    NEW.id, ${NOW}, ${NOW};
  INSERT INTO meeting_search (rowid, title, body)
  SELECT fts_rowid, ${source.title}, ${source.body}
  FROM meeting_search_docs WHERE id = '${source.name}:' || NEW.id;`;

const triggersFor = ({ source }: SourceParams): string => `
CREATE TRIGGER meeting_search_${source.name}_insert AFTER INSERT ON ${source.table} BEGIN
  DELETE FROM meeting_search_docs WHERE id = '${source.name}:' || NEW.id;${writeDoc({ source })}
END;

CREATE TRIGGER meeting_search_${source.name}_update AFTER UPDATE OF ${source.watched} ON ${source.table}
WHEN ${source.updatedWhen} BEGIN
  DELETE FROM meeting_search_docs WHERE id = '${source.name}:' || NEW.id;${writeDoc({ source })}
END;
`;

const SOURCES: ReadonlyArray<SearchedSource> = [
  {
    name: 'title',
    table: 'meetings',
    link: 'meeting_id',
    watched: 'title_snapshot',
    updatedWhen: `OLD.title_snapshot IS NOT NEW.title_snapshot
  AND EXISTS (SELECT 1 FROM meeting_search_docs WHERE id = 'title:' || NEW.id)`,
    title: 'NEW.title_snapshot',
    body: `''`,
  },
  {
    name: 'report',
    table: 'meeting_reports',
    link: 'report_id',
    watched: 'summary, decisions_json, actions_json, sections',
    updatedWhen: '1',
    title: `''`,
    body: meetingReportTextSql({ row: 'NEW' }),
  },
  {
    name: 'line',
    table: 'meeting_segments',
    link: 'segment_id',
    watched: 'text',
    updatedWhen: 'OLD.text IS NOT NEW.text',
    title: `''`,
    body: 'NEW.text',
  },
];

export const m274MeetingSearch = `
CREATE VIRTUAL TABLE meeting_search USING fts5(
  title,
  body,
  tokenize = 'unicode61 remove_diacritics 2'
);

INSERT INTO meeting_search (meeting_search, rank) VALUES ('secure-delete', 1);

CREATE TABLE meeting_search_docs (
  id TEXT PRIMARY KEY,
  fts_rowid INTEGER NOT NULL UNIQUE,
  meeting_id TEXT UNIQUE REFERENCES meetings(id) ON DELETE CASCADE,
  report_id TEXT UNIQUE REFERENCES meeting_reports(id) ON DELETE CASCADE,
  segment_id TEXT UNIQUE REFERENCES meeting_segments(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK ((meeting_id IS NOT NULL) + (report_id IS NOT NULL) + (segment_id IS NOT NULL) = 1)
);

CREATE TRIGGER meeting_search_docs_delete AFTER DELETE ON meeting_search_docs BEGIN
  DELETE FROM meeting_search WHERE rowid = OLD.fts_rowid;
END;
${SOURCES.map((source) => triggersFor({ source })).join('')}`;
