import type { MeetingId, MeetingSegmentChannel } from './meetings';

export type MeetingTextFact = Readonly<{
  meetingId: MeetingId;
  segmentCount: number;
  spanMs: number;
  isLive: boolean;
}>;

export type MeetingTranscriptLine = Readonly<{
  id: string;
  channel: MeetingSegmentChannel;
  startMs: number;
  endMs: number;
  text: string;
  speakerKey: string | null;
}>;

export type MeetingCaptureSpan = Readonly<{
  startedAt: number;
  endedAt: number | null;
}>;

export const MEETING_REPORT_SECTION_KINDS = [
  'summary',
  'decisions',
  'actions',
  'owners',
  'open_questions',
  'client_update',
  'timeline',
  'risks',
] as const;
export type MeetingReportSectionKind = (typeof MEETING_REPORT_SECTION_KINDS)[number];

export const MEETING_REPORT_RISK_LEVELS = ['low', 'medium', 'high'] as const;
export type MeetingReportRiskLevel = (typeof MEETING_REPORT_RISK_LEVELS)[number];

export type MeetingReportSection =
  | Readonly<{ kind: 'summary'; text: string }>
  | Readonly<{
      kind: 'decisions';
      items: ReadonlyArray<Readonly<{ text: string; owner: string | null; when: string | null }>>;
    }>
  | Readonly<{
      kind: 'actions';
      items: ReadonlyArray<Readonly<{ text: string; owner: string | null }>>;
    }>
  | Readonly<{
      kind: 'owners';
      items: ReadonlyArray<Readonly<{ owner: string; what: string; when: string | null }>>;
    }>
  | Readonly<{ kind: 'open_questions'; items: ReadonlyArray<string> }>
  | Readonly<{
      kind: 'client_update';
      blocks: ReadonlyArray<Readonly<{ heading: string; lines: ReadonlyArray<string> }>>;
    }>
  | Readonly<{
      kind: 'timeline';
      items: ReadonlyArray<Readonly<{ at: string; text: string }>>;
    }>
  | Readonly<{
      kind: 'risks';
      items: ReadonlyArray<Readonly<{ text: string; level: MeetingReportRiskLevel | null }>>;
    }>;
