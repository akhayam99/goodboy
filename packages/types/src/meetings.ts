import type { CalendarSourceId } from './calendar';
import type { MeetingId } from './ids';

export type { MeetingId } from './ids';
export * from './meetingText';

export type MeetingCaptureId = string & { readonly __brand: 'MeetingCaptureId' };
export type MeetingSegmentId = string & { readonly __brand: 'MeetingSegmentId' };
export type MeetingSpeakerId = string & { readonly __brand: 'MeetingSpeakerId' };
export type MeetingReportId = string & { readonly __brand: 'MeetingReportId' };

export const MEETING_CAPTURE_STATES = [
  'recording',
  'paused',
  'stopping',
  'stopped',
  'failed',
] as const;
export type MeetingCaptureState = (typeof MEETING_CAPTURE_STATES)[number];

export const MEETING_SEGMENT_CHANNELS = ['mic', 'call'] as const;
export type MeetingSegmentChannel = (typeof MEETING_SEGMENT_CHANNELS)[number];

export const DEFAULT_MEETING_RETENTION_DAYS = 90;

export type Meeting = Readonly<{
  id: MeetingId;
  sourceId: CalendarSourceId | null;
  eventUid: string;
  occurrenceDate: number;
  titleSnapshot: string;
  startAt: number;
  endAt: number;
  canAskRead: boolean;
  keepUntil: number | null;
  createdAt: number;
  updatedAt: number;
}>;

export type MeetingKey = Readonly<{
  sourceId: CalendarSourceId | null;
  eventUid: string;
  occurrenceDate: number;
}>;

export type MeetingCapture = Readonly<{
  id: MeetingCaptureId;
  meetingId: MeetingId;
  state: MeetingCaptureState;
  startedAt: number;
  endedAt: number | null;
  engine: string;
  model: string;
  language: string;
  createdAt: number;
  updatedAt: number;
}>;

export type MeetingSegment = Readonly<{
  id: MeetingSegmentId;
  captureId: MeetingCaptureId;
  seq: number;
  channel: MeetingSegmentChannel;
  startMs: number;
  endMs: number;
  text: string;
  confidence: number | null;
  speakerKey: string | null;
  createdAt: number;
  updatedAt: number;
}>;

export type MeetingSpeaker = Readonly<{
  id: MeetingSpeakerId;
  meetingId: MeetingId;
  speakerKey: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}>;

export type MeetingReport = Readonly<{
  id: MeetingReportId;
  meetingId: MeetingId;
  provider: string;
  model: string;
  wordsSent: number;
  summary: string;
  decisionsJson: string;
  actionsJson: string;
  createdAt: number;
  updatedAt: number;
}>;
