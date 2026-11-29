import { setMeetingCanAskRead as writeCanAskRead } from '@goodboy/db/meetings';
import type { MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { MEETING_DELETED_LINE } from './meetingsErrors';

type Params = {
  readonly meetingId: MeetingId;
  readonly canAskRead: boolean;
  readonly now: number;
};

export const setMeetingCanAskRead = ({ get }: SliceDeps) => {
  return async ({ meetingId, canAskRead, now }: Params): Promise<CommitResult<boolean>> => {
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't change who can read this meeting",
      target: {},
      step: async () => {
        const isChanged = await writeCanAskRead({
          db: tauriDatabase,
          meetingId,
          canAskRead,
          updatedAt: now,
        });
        if (!isChanged) {
          throw new Error(MEETING_DELETED_LINE);
        }
        return canAskRead;
      },
      commit: () => undefined,
    });
    await get().loadMeetingPage({ meetingId, now });
    return result;
  };
};
