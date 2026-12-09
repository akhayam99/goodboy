import type { Meeting, MeetingCaptureMove, MeetingSpeaker } from '@goodboy/types';

export type MergeOutcome = Readonly<{
  receipt: MeetingCaptureMove;
  source: Meeting;
  target: Meeting;
  sourceSpeakers: ReadonlyArray<MeetingSpeaker>;
  addedSpeakerKeys: ReadonlyArray<string>;
  isSourceRemoved: boolean;
}>;
