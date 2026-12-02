import type { MeetingRecorderSnapshot } from '@goodboy/types';

type Params = {
  readonly fresh: MeetingRecorderSnapshot;
  readonly meetingKey: string;
  readonly isLeaveEnd: boolean;
  readonly now: number;
};

export const isAutoStopDueOf = ({ fresh, meetingKey, isLeaveEnd, now }: Params): boolean => {
  if (fresh.meetingKey !== meetingKey) {
    return false;
  }
  if (fresh.state !== 'recording' && fresh.state !== 'paused') {
    return false;
  }
  if (fresh.keepGoingUntil !== null && now < fresh.keepGoingUntil) {
    return false;
  }
  return !isLeaveEnd || (fresh.state === 'paused' && fresh.pauseCause === 'left');
};
