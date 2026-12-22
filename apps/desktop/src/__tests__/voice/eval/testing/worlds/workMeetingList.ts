import { brandId, type MeetingId } from '@goodboy/types';
import type { MeetingState } from '../../../../../features/meetings/meetingStateOf';

type Params = {
  readonly id: string;
  readonly title: string;
  readonly day: number;
  readonly hasReport: boolean;
};

const meetingOf = ({ id, title, day, hasReport }: Params): MeetingState => {
  const startAt = Date.UTC(2026, 11, day, 9, 0);
  return {
    meeting: {
      id: brandId<MeetingId>({ value: id }),
      sourceId: null,
      eventUid: id,
      occurrenceDate: startAt,
      titleSnapshot: title,
      startAt,
      endAt: startAt + 1_800_000,
      createdAt: startAt,
      updatedAt: startAt,
    },
    noteCount: 1,
    transcriptMinutes: 30,
    hasReport,
    isTranscribing: false,
    marks: [],
  };
};

export const workMeetingList: ReadonlyArray<MeetingState> = [
  meetingOf({ id: 'meeting-acme', title: 'Acme review', day: 15, hasReport: true }),
  meetingOf({ id: 'meeting-standup', title: 'Northwind standup', day: 14, hasReport: false }),
  meetingOf({ id: 'meeting-planning', title: 'Cascadia planning', day: 11, hasReport: false }),
];
