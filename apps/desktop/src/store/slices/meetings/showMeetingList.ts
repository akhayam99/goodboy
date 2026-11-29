import type { SliceDeps } from '../../slice-types';
import { enterMeetingsStudio } from './enterMeetingsStudio';

export const showMeetingList = ({ set, get }: SliceDeps) => {
  return (): void => {
    enterMeetingsStudio({ get });
    set({ meetingsView: { kind: 'list' }, meetingPage: null });
  };
};
