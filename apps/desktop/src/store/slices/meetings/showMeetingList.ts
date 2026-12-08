import type { SliceDeps } from '../../slice-types';
import { enterMeetingsStudio } from './enterMeetingsStudio';

export const showMeetingList = ({ set, get }: SliceDeps) => {
  return (): void => {
    enterMeetingsStudio({ get, meetingId: null });
    set({ meetingsView: { kind: 'list' }, meetingPage: null });
  };
};
