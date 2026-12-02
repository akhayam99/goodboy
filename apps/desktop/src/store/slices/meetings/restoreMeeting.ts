import { restoreMeetingSnapshot } from '@goodboy/db/meetings';
import type { MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { forgetMeetingUndo } from './forgetMeetingUndo';
import { MEETING_UNDO_CONFLICT_LINE, MEETING_UNDO_PURGED_LINE } from './meetingsErrors';
import { meetingsWrites } from './meetingsWrites';

type Params = {
  readonly meetingId: MeetingId;
};

const NOTHING_TO_RESTORE = new Error('The undo window for this meeting is over.');

export const restoreMeeting = ({ set, get }: SliceDeps) => {
  return async ({ meetingId }: Params): Promise<CommitResult<boolean>> => {
    const undo = get().meetingUndos[meetingId];
    if (undo === undefined || meetingsWrites.restoring.has(meetingId)) {
      return { isOk: false, error: NOTHING_TO_RESTORE };
    }
    meetingsWrites.restoring.add(meetingId);
    try {
      const result = await commitAfterConfirm({
        get,
        failureTitle: "Couldn't undo the delete",
        target: {},
        step: () => restoreMeetingSnapshot({ db: tauriDatabase, snapshot: undo.snapshot }),
        commit: () => forgetMeetingUndo({ set, meetingId }),
      });
      if (!result.isOk) {
        return result;
      }
      if (result.value.status === 'purged') {
        forgetMeetingUndo({ set, meetingId });
        const error = new Error(MEETING_UNDO_PURGED_LINE);
        await get().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't undo the delete",
          error,
        });
        return { isOk: false, error };
      }
      if (result.value.status === 'conflict') {
        const error = new Error(MEETING_UNDO_CONFLICT_LINE);
        await get().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't undo the delete",
          error,
        });
        return { isOk: false, error };
      }
      set((state) => ({
        meetingPage:
          state.meetingPage?.meetingId === meetingId
            ? { status: 'loading', meetingId }
            : state.meetingPage,
      }));
      await get().loadMeetings();
      const view = get().meetingsView;
      if (view.kind === 'meeting' && view.meetingId === meetingId) {
        await get().loadMeetingPage({ meetingId });
      }
      return { isOk: true, value: true };
    } finally {
      meetingsWrites.restoring.delete(meetingId);
    }
  };
};
