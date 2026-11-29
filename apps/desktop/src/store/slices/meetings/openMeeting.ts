import type { MeetingId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly meetingId: MeetingId;
  readonly now: number;
};

export const openMeeting = ({ set, get }: SliceDeps) => {
  return async ({ meetingId, now }: Params): Promise<void> => {
    set({
      meetingsView: { kind: 'meeting', meetingId },
      meetingPage: { status: 'loading', meetingId },
    });
    await get().loadMeetingPage({ meetingId, now });
  };
};
