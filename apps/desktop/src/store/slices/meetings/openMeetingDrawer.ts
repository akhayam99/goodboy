import type { MeetingId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly meetingId: MeetingId;
  readonly fromEventId: string | null;
};

export const openMeetingDrawer = ({ get }: SliceDeps) => {
  return async ({ meetingId, fromEventId }: Params): Promise<void> => {
    get().openDrawer({
      kind: 'calendar-meeting',
      sessionId: null,
      payload: { meetingId, fromEventId },
    });
    get().showMeetingDetail({ meetingId });
    await get().loadMeetingPage({ meetingId });
  };
};
