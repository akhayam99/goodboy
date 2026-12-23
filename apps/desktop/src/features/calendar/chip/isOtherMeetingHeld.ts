import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { isLapsedLeaveOf } from './isLapsedLeaveOf';

type Params = {
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly meetingKey: string;
  readonly now: number;
};

export const isOtherMeetingHeld = ({ snapshot, meetingKey, now }: Params): boolean => {
  if (snapshot === null || snapshot.meetingKey === null || snapshot.meetingKey === meetingKey) {
    return false;
  }
  if (snapshot.state === 'idle' || snapshot.state === 'failed') {
    return false;
  }
  return !isLapsedLeaveOf({ snapshot, now });
};
