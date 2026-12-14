import { readMeeting } from '@goodboy/db/meetings';
import type { Meeting, MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly meetingId: MeetingId;
};

export const readMeetingById = () => {
  return ({ meetingId }: Params): Promise<Meeting | null> =>
    readMeeting({ db: tauriDatabase, meetingId });
};
