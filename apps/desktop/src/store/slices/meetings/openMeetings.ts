import type { SliceDeps } from '../../slice-types';

export const openMeetings = ({ set }: SliceDeps) => {
  return (): void => {
    set({ meetingsView: { kind: 'list' }, meetingPage: null });
  };
};
