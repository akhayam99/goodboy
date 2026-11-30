import { deleteMeeting } from '@goodboy/db/meetings';
import type { MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly meetingId: MeetingId;
};

export const deleteMeetingForGood = ({ set, get }: SliceDeps) => {
  return async ({ meetingId }: Params): Promise<CommitResult<boolean>> => {
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't delete this meeting",
      target: {},
      step: () => deleteMeeting({ db: tauriDatabase, meetingId }),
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
    }
    return result;
  };
};
