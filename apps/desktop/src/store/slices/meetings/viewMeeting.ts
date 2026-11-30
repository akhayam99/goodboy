import type { MeetingId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly meetingId: MeetingId;
};

export const viewMeeting = ({ get }: SliceDeps) => {
  return async ({ meetingId }: Params): Promise<void> => {
    get().showMeeting({ meetingId });
    await get().loadMeetingPage({ meetingId });
  };
};
