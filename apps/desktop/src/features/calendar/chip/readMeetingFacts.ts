import { readMeeting } from '@goodboy/db/meetings';
import { brandId, type MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { AD_HOC_SPAN_MS } from './adhocCallOf';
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
  if (meeting === null) {
    return null;
  }
  const isAdHoc = isAdHocMeetingOf({ meeting });
  return {
    title: meeting.titleSnapshot,
    endAt: isAdHoc ? meeting.startAt + AD_HOC_SPAN_MS : meeting.endAt,
    isAdHoc,
  };
};
