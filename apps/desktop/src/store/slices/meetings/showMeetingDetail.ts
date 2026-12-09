import type { MeetingId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly meetingId: MeetingId;
};

export const showMeetingDetail = ({ set }: SliceDeps) => {
  return ({ meetingId }: Params): void => {
    set((state) =>
      state.meetingPage?.meetingId === meetingId
        ? {}
        : { meetingPage: { status: 'loading', meetingId } },
    );
  };
};
