import type { MeetingId } from '@goodboy/types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { isMeetingOpen } from './isMeetingOpen';
import { meetingsWrites } from './meetingsWrites';
import { readMeetingDetail } from './readMeetingDetail';

type Params = {
  readonly meetingId: MeetingId;
};

export const loadMeetingPage = ({ set, get }: SliceDeps) => {
  return async ({ meetingId }: Params): Promise<void> => {
    const claimed = meetingsWrites.loads.claim({ key: meetingsWrites.pageKey({ meetingId }) });
    const isShown = (): boolean => {
      const state = get();
      return (
        claimed.isCurrent() &&
        state.meetingPage?.meetingId === meetingId &&
        isMeetingOpen({ state, meetingId })
      );
    };
    try {
      const detail = await readMeetingDetail({ meetingId });
      if (!isShown()) {
        return;
      }
      if (detail === null) {
        set({ meetingPage: { status: 'deleted', meetingId } });
        return;
      }
      set({
        meetingPage: {
          status: 'ready',
          meetingId,
          detail,
        },
      });
    } catch (error) {
      if (!isShown()) {
        return;
      }
      await get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't load this meeting",
        error,
      });
    }
  };
};
