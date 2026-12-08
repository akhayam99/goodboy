import type { MeetingId } from '@goodboy/types';
import type { MeetingTab } from '../../../features/meetings/meetingTab';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly meetingId: MeetingId;
  readonly tab?: MeetingTab;
};

export const viewMeeting = ({ get }: SliceDeps) => {
  return async ({ meetingId, tab }: Params): Promise<void> => {
    get().showMeeting({ meetingId, ...(tab !== undefined && { tab }) });
    await get().loadMeetingPage({ meetingId });
  };
};
