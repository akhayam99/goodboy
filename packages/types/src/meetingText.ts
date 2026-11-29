import type { MeetingId, MeetingSegmentChannel } from './meetings';

export type MeetingTextFact = Readonly<{
  meetingId: MeetingId;
  segmentCount: number;
  spanMs: number;
  textEndAt: number;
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
