import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { sweepPlanOf } from '../../../features/meetings/retentionOf';
import { meetingsWrites } from './meetingsWrites';
import { readMeetingList } from './readMeetingList';
import { readRetentionDays } from './readRetentionDays';

type Params = {
  readonly now: number;
};

export const loadMeetings = ({ set, get }: SliceDeps) => {
  return async ({ now }: Params): Promise<void> => {
    const claimed = meetingsWrites.loads.claim({ key: meetingsWrites.listKey });
    try {
      const retentionDays = await readRetentionDays({ get });
      const { states, facts } = await readMeetingList({ retentionDays, now });
      if (!claimed.isCurrent()) {
        return;
      }
      const plan = sweepPlanOf({
        meetings: states.map((state) => state.meeting),
        facts,
        retentionDays,
        now,
      });
      set({ meetingsList: states, meetingsFacts: facts, meetingsWarnings: plan.warnings });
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
