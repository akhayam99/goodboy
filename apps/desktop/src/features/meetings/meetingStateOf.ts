import type { Meeting, MeetingTextFact } from '@goodboy/types';
import { meetingMarksOf, type MeetingMark } from './meetingMarksOf';
import { expiryOf, isKeptOf } from './retentionOf';

const MINUTE_MS = 60_000;

export type MeetingState = Readonly<{
  meeting: Meeting;
  noteCount: number;
  transcriptMinutes: number | null;
  hasReport: boolean;
  isTranscribing: boolean;
  isKept: boolean;
  expiresAt: number | null;
  marks: ReadonlyArray<MeetingMark>;
}>;

type Params = {
  readonly meeting: Meeting;
  readonly noteCount: number;
  readonly fact: MeetingTextFact | null;
  readonly hasReport: boolean;
  readonly retentionDays: number;
  readonly now: number;
};

export const meetingStateOf = ({
  meeting,
  noteCount,
  fact,
  hasReport,
  retentionDays,
  now,
}: Params): MeetingState => {
  const hasTranscript = fact !== null && fact.segmentCount > 0;
  const isTranscribing = fact?.isLive === true;
  const isKept = isKeptOf({ meeting, now });
  const expiresAt = isKept ? null : expiryOf({ fact, retentionDays });
  return {
    meeting,
    noteCount,
    transcriptMinutes:
      hasTranscript && fact !== null ? Math.max(1, Math.ceil(fact.spanMs / MINUTE_MS)) : null,
    hasReport,
    isTranscribing,
    isKept,
    expiresAt,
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
