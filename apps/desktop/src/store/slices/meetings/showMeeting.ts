import type { MeetingId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly meetingId: MeetingId;
};

export const showMeeting = ({ set }: SliceDeps) => {
  return ({ meetingId }: Params): void => {
    set({
      meetingsView: { kind: 'meeting', meetingId },
      meetingPage: { status: 'loading', meetingId },
    });
  };
};
