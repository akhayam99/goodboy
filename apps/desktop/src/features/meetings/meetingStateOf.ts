import type { Meeting, MeetingTextFact } from '@goodboy/types';
import { meetingMarksOf, type MeetingMark } from './meetingMarksOf';

const MINUTE_MS = 60_000;

export type MeetingState = Readonly<{
  meeting: Meeting;
  noteCount: number;
  transcriptMinutes: number | null;
  hasReport: boolean;
  isTranscribing: boolean;
  marks: ReadonlyArray<MeetingMark>;
}>;

type Params = {
  readonly meeting: Meeting;
  readonly noteCount: number;
  readonly fact: MeetingTextFact | null;
  readonly hasReport: boolean;
};

export const meetingStateOf = ({ meeting, noteCount, fact, hasReport }: Params): MeetingState => {
  const hasTranscript = fact !== null && fact.segmentCount > 0;
  const isTranscribing = fact?.isLive === true;
  return {
    meeting,
    noteCount,
    transcriptMinutes:
      hasTranscript && fact !== null ? Math.max(1, Math.ceil(fact.spanMs / MINUTE_MS)) : null,
    hasReport,
    isTranscribing,
    marks: meetingMarksOf({
      hasNotes: noteCount > 0,
      hasTranscript,
      hasReport,
      isTranscribing,
    }),
  };
};

type HoldsParams = {
  readonly state: MeetingState;
};

export const holdsAnythingOf = ({ state }: HoldsParams): boolean =>
  state.noteCount > 0 ||
  state.transcriptMinutes !== null ||
  state.hasReport ||
  state.isTranscribing;
