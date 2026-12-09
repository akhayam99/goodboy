import type { Meeting } from '@goodboy/types';
import type { MeetingState } from '../meetingStateOf';

const MAX_TARGETS = 8;

type Params = {
  readonly meeting: Meeting;
  readonly states: ReadonlyArray<MeetingState>;
};

export const mergeTargetsOf = ({ meeting, states }: Params): ReadonlyArray<Meeting> =>
  states
    .filter(
      (state) =>
        state.meeting.id !== meeting.id &&
        state.transcriptMinutes !== null &&
        !state.isTranscribing,
    )
    .map((state) => state.meeting)
    .sort((a, b) => b.startAt - a.startAt)
    .slice(0, MAX_TARGETS);
