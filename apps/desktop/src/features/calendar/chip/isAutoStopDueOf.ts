import type { MeetingRecorderSnapshot } from '@goodboy/types';
import type { CallEnd } from './callEndOf';

type Params = {
  readonly fresh: MeetingRecorderSnapshot;
  readonly meetingKey: string;
  readonly isLeaveEnd: boolean;
  readonly callEnd: CallEnd | null;
  readonly now: number;
};

export const isAutoStopDueOf = ({
  fresh,
  meetingKey,
  isLeaveEnd,
  callEnd,
  now,
}: Params): boolean => {
  if (fresh.meetingKey !== meetingKey) {
    return false;
  }
  if (fresh.state !== 'recording' && fresh.state !== 'paused') {
    return false;
  }
  if (fresh.keepGoingUntil !== null && now < fresh.keepGoingUntil) {
    return false;
  }
  if (isLeaveEnd) {
    return fresh.state === 'paused' && fresh.pauseCause === 'left';
  }
  return callEnd !== null && now >= callEnd.stopAt;
};
