import type { MeetingId } from '@goodboy/types';
import type { MeetingState } from '../../meetings/meetingStateOf';

type Params = {
  readonly states: ReadonlyArray<MeetingState>;
  readonly failedIds: ReadonlySet<MeetingId>;
  readonly limit: number;
};

export type TranscriptToFinish = Readonly<{
  meetingId: MeetingId;
  title: string;
  startAt: number;
  reason: 'failed' | 'no-report';
}>;

export type TranscriptsToFinish = Readonly<{
  total: number;
  failedCount: number;
  rows: ReadonlyArray<TranscriptToFinish>;
}>;

export const transcriptsToFinishOf = ({
  states,
  failedIds,
  limit,
}: Params): TranscriptsToFinish => {
  const all = states
    .filter((state) => !state.isTranscribing)
    .flatMap((state): ReadonlyArray<TranscriptToFinish> => {
      const meeting = state.meeting;
      if (failedIds.has(meeting.id) && state.transcriptMinutes === null) {
        return [
          {
            meetingId: meeting.id,
            title: meeting.titleSnapshot,
            startAt: meeting.startAt,
            reason: 'failed',
          },
        ];
      }
      if (state.transcriptMinutes !== null && !state.hasReport) {
        return [
          {
            meetingId: meeting.id,
            title: meeting.titleSnapshot,
            startAt: meeting.startAt,
            reason: 'no-report',
          },
        ];
      }
      return [];
    })
    .sort((left, right) => right.startAt - left.startAt);
  return {
    total: all.length,
    failedCount: all.filter((row) => row.reason === 'failed').length,
    rows: all.slice(0, Math.max(0, limit)),
  };
};
