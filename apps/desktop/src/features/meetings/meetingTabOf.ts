import type { MeetingTab } from './meetingTab';

type Params = {
  readonly startAt: number;
  readonly endAt: number;
  readonly now: number;
};

export const meetingTabOf = ({ startAt, endAt, now }: Params): MeetingTab => {
  if (now < startAt) {
    return 'notes';
  }
  if (now < endAt) {
    return 'transcript';
  }
  return 'report';
};
