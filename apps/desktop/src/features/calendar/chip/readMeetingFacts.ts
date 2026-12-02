import { readMeeting } from '@goodboy/db/meetings';
import { brandId, type MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { isAdHocMeetingOf } from './isAdHocMeetingOf';

type Params = {
  readonly meetingKey: string;
};

export type MeetingFacts = Readonly<{
  title: string;
  endAt: number;
  isAdHoc: boolean;
}>;

export const readMeetingFacts = async ({ meetingKey }: Params): Promise<MeetingFacts | null> => {
  const meeting = await readMeeting({
    db: tauriDatabase,
    meetingId: brandId<MeetingId>({ value: meetingKey }),
  });
  return meeting === null
    ? null
    : {
        title: meeting.titleSnapshot,
        endAt: meeting.endAt,
        isAdHoc: isAdHocMeetingOf({ meeting }),
      };
};
