import type { MeetingId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import { enterMeetingsStudio } from './enterMeetingsStudio';

type Params = {
  readonly meetingId: MeetingId;
};

export const showMeeting = ({ set, get }: SliceDeps) => {
  return ({ meetingId }: Params): void => {
    enterMeetingsStudio({ get, meetingId });
    set((state) => ({
      meetingsView: { kind: 'meeting', meetingId },
      meetingPage:
        state.meetingPage?.meetingId === meetingId && state.meetingPage.status === 'ready'
          ? state.meetingPage
          : { status: 'loading', meetingId },
    }));
  };
};
