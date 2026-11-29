import type { MeetingId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import { enterMeetingsStudio } from './enterMeetingsStudio';

type Params = {
  readonly meetingId: MeetingId;
};

export const showMeeting = ({ set, get }: SliceDeps) => {
  return ({ meetingId }: Params): void => {
    enterMeetingsStudio({ get });
    set({
      meetingsView: { kind: 'meeting', meetingId },
      meetingPage: { status: 'loading', meetingId },
    });
  };
};
