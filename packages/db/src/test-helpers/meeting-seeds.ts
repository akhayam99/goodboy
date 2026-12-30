import { brandId, type MeetingId, type MeetingReportSection } from '@goodboy/types';
import type { Database } from '../client';
import { insertRow } from './migration-rows';

type LineSeed = Readonly<{
  text: string;
  channel?: 'mic' | 'call';
  speaker?: string;
}>;

type Params = {
  readonly db: Database;
  readonly id: string;
  readonly title: string;
  readonly startAt: number;
  readonly lines?: ReadonlyArray<LineSeed>;
  readonly captureState?: 'recording' | 'paused' | 'stopping' | 'stopped';
  readonly report?: Readonly<{
    summary: string;
    sections?: ReadonlyArray<MeetingReportSection>;
    decisions?: ReadonlyArray<string>;
  }>;
};

export const seedMeetingText = async ({
  db,
  id,
  title,
  startAt,
  lines = [],
  captureState = 'stopped',
  report,
}: Params): Promise<MeetingId> => {
  await insertRow({
    db,
    table: 'meetings',
    row: {
      id,
      event_uid: `${id}@northwind.example`,
      occurrence_date: startAt,
      title_snapshot: title,
      start_at: startAt,
      end_at: startAt + 1_800_000,
      created_at: 1,
      updated_at: 1,
    },
  });
  if (lines.length > 0) {
    await insertRow({
      db,
      table: 'meeting_captures',
      row: {
        id: `cap-${id}`,
        meeting_id: id,
        state: captureState,
        started_at: startAt,
        ended_at: startAt + 1_800_000,
        created_at: 1,
        updated_at: 1,
      },
    });
  }
  for (const [seq, line] of lines.entries()) {
    await insertRow({
      db,
      table: 'meeting_segments',
      row: {
        id: `seg-${id}-${seq}`,
        capture_id: `cap-${id}`,
        seq,
        channel: line.channel ?? 'call',
        start_ms: seq * 10_000,
        end_ms: seq * 10_000 + 9_000,
        text: line.text,
        speaker_key: line.speaker ?? null,
        created_at: 1,
        updated_at: 1,
      },
    });
  }
  if (report !== undefined) {
    await insertRow({
      db,
      table: 'meeting_reports',
      row: {
        id: `rep-${id}`,
        meeting_id: id,
        provider: 'anthropic',
        model: 'sonnet',
        words_sent: 40,
        summary: report.summary,
        decisions_json: JSON.stringify(report.decisions ?? []),
        actions_json: '[]',
        sections: JSON.stringify(report.sections ?? []),
        created_at: 1,
        updated_at: 1,
      },
    });
  }
  return brandId<MeetingId>({ value: id });
};
