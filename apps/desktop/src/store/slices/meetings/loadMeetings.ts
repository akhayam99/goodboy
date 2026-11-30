import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { meetingsWrites } from './meetingsWrites';
import { readMeetingList } from './readMeetingList';

export const loadMeetings = ({ set, get }: SliceDeps) => {
  return async (): Promise<void> => {
    const claimed = meetingsWrites.loads.claim({ key: meetingsWrites.listKey });
    try {
      const { states, facts } = await readMeetingList();
      if (!claimed.isCurrent()) {
        return;
      }
      set({ meetingsList: states, meetingsFacts: facts });
    } catch (error) {
      if (!claimed.isCurrent()) {
        return;
      }
      await get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't load your meetings",
        error,
      });
    }
  };
};
