import type { SliceDeps } from '../../slice-types';
import { meetingsWrites } from './meetingsWrites';

export const closeMeetings = ({ set, get }: SliceDeps) => {
  return (): void => {
    const view = get().meetingsView;
    if (view.kind === 'meeting') {
      meetingsWrites.loads.cancel({ key: meetingsWrites.pageKey({ meetingId: view.meetingId }) });
    }
    set({ meetingsView: { kind: 'closed' }, meetingPage: null });
  };
};
