import { brandId, type MeetingId, type MeetingReport, type MeetingReportId } from '@goodboy/types';
import type { Database } from '../client';

type ReportRow = {
  readonly id: string;
  readonly meeting_id: string;
  readonly provider: string;
  readonly model: string;
  readonly words_sent: number;
  readonly summary: string;
  readonly decisions_json: string;
  readonly actions_json: string;
  readonly ask: string;
  readonly sections: string;
  readonly created_at: number;
  readonly updated_at: number;
};

type ReadParams = {
  readonly db: Database;
  readonly meetingId: MeetingId;
};

export const readMeetingReport = async ({
  db,
  meetingId,
}: ReadParams): Promise<MeetingReport | null> => {
  const rows = await db.select<ReportRow>(
    `SELECT id, meeting_id, provider, model, words_sent, summary, decisions_json, actions_json,
       ask, sections, created_at, updated_at
     FROM meeting_reports WHERE meeting_id = ?`,
    [meetingId],
  );
  const row = rows[0];
  if (row === undefined) {
    return null;
  }
  return {
    id: brandId<MeetingReportId>({ value: row.id }),
    meetingId: brandId<MeetingId>({ value: row.meeting_id }),
    provider: row.provider,
    model: row.model,
    wordsSent: row.words_sent,
    summary: row.summary,
    decisionsJson: row.decisions_json,
    actionsJson: row.actions_json,
    ask: row.ask,
    sectionsJson: row.sections,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

type SaveParams = {
  readonly db: Database;
  readonly report: MeetingReport;
};

export const saveMeetingReport = async ({ db, report }: SaveParams): Promise<void> => {
  await db.execute(
    `INSERT INTO meeting_reports
       (id, meeting_id, provider, model, words_sent, summary, decisions_json, actions_json,
        ask, sections, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (meeting_id) DO UPDATE SET
       provider = excluded.provider,
       model = excluded.model,
       words_sent = excluded.words_sent,
       summary = excluded.summary,
       decisions_json = excluded.decisions_json,
       actions_json = excluded.actions_json,
       ask = excluded.ask,
       sections = excluded.sections,
       updated_at = excluded.updated_at`,
    [
      report.id,
      report.meetingId,
      report.provider,
      report.model,
      report.wordsSent,
      report.summary,
      report.decisionsJson,
      report.actionsJson,
      report.ask,
      report.sectionsJson,
      report.createdAt,
      report.updatedAt,
    ],
  );
};

export const deleteMeetingReport = async ({ db, meetingId }: ReadParams): Promise<boolean> => {
  const result = await db.execute('DELETE FROM meeting_reports WHERE meeting_id = ?', [meetingId]);
  return result.rowsAffected > 0;
};
