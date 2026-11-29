import type { SliceDeps } from '../../slice-types';

export const showMeetingList = ({ set }: SliceDeps) => {
  return (): void => {
    set({ meetingsView: { kind: 'list' }, meetingPage: null });
  };
};
