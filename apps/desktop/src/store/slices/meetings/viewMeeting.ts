import type { MeetingId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly meetingId: MeetingId;
  readonly now: number;
};

export const viewMeeting = ({ get }: SliceDeps) => {
  return async ({ meetingId, now }: Params): Promise<void> => {
    get().showMeeting({ meetingId });
    await get().loadMeetingPage({ meetingId, now });
  };
};
