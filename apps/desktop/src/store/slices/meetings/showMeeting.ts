import type { MeetingId } from '@goodboy/types';
import type { MeetingTab } from '../../../features/meetings/meetingTab';
import type { SliceDeps } from '../../slice-types';
import { enterMeetingsStudio } from './enterMeetingsStudio';

type Params = {
  readonly meetingId: MeetingId;
  readonly tab?: MeetingTab;
};

export const showMeeting = ({ set, get }: SliceDeps) => {
  return ({ meetingId, tab = 'notes' }: Params): void => {
    enterMeetingsStudio({ get, meetingId });
    set((state) => ({
      meetingsView: { kind: 'meeting', meetingId, tab },
      meetingPage:
        state.meetingPage?.meetingId === meetingId && state.meetingPage.status === 'ready'
          ? state.meetingPage
          : { status: 'loading', meetingId },
    }));
  };
};
