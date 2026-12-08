import type { MeetingId } from '@goodboy/types';
import type { MeetingTab } from '../../../features/meetings/meetingTab';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly meetingId: MeetingId;
  readonly tab: MeetingTab;
  readonly fromEventId: string | null;
};

export const openMeetingDrawer = ({ get }: SliceDeps) => {
  return async ({ meetingId, tab, fromEventId }: Params): Promise<void> => {
    get().openDrawer({
      kind: 'calendar-meeting',
      sessionId: null,
      payload: { meetingId, tab, fromEventId },
    });
    get().showMeetingDetail({ meetingId });
    await get().loadMeetingPage({ meetingId });
  };
};
