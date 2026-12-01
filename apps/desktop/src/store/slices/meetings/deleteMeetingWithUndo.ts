import { deleteMeetingWithSnapshot } from '@goodboy/db/meetings';
import type { MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { MEETING_BUSY_LINE } from './meetingsErrors';
import { rememberMeetingUndo } from './rememberMeetingUndo';

type Params = {
  readonly meetingId: MeetingId;
  readonly minutes: number;
};

export const deleteMeetingWithUndo = ({ set, get }: SliceDeps) => {
  return async ({ meetingId, minutes }: Params): Promise<CommitResult<boolean>> => {
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't delete this meeting",
      target: {},
      step: async () => {
        const outcome = await deleteMeetingWithSnapshot({ db: tauriDatabase, meetingId });
        if (outcome.status === 'busy') {
          throw new Error(MEETING_BUSY_LINE);
        }
        return outcome;
      },
      commit: () => {
        set((state) => ({
          meetingsList:
            state.meetingsList === null
              ? null
              : state.meetingsList.filter((entry) => entry.meeting.id !== meetingId),
          meetingPage:
            state.meetingPage?.meetingId === meetingId
              ? { status: 'deleted', meetingId }
              : state.meetingPage,
        }));
      },
    });
    if (!result.isOk) {
      await get().loadMeetings();
      return result;
    }
    const { value: outcome } = result;
    if (outcome.status === 'deleted') {
      rememberMeetingUndo({ set, undo: { meetingId, snapshot: outcome.snapshot, minutes } });
    }
    return { isOk: true, value: outcome.status === 'deleted' };
  };
};
