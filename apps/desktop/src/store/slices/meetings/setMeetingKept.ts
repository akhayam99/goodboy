import { setMeetingKeepUntil } from '@goodboy/db/meetings';
import type { MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { KEEP_FOREVER_AT } from '../../../features/meetings/retentionOf';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { MEETING_DELETED_LINE } from './meetingsErrors';

type Params = {
  readonly meetingId: MeetingId;
  readonly isKept: boolean;
  readonly now: number;
};

export const setMeetingKept = ({ get }: SliceDeps) => {
  return async ({ meetingId, isKept, now }: Params): Promise<CommitResult<boolean>> => {
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't change how long this transcript is kept",
      target: {},
      step: async () => {
        const isChanged = await setMeetingKeepUntil({
          db: tauriDatabase,
          meetingId,
          keepUntil: isKept ? KEEP_FOREVER_AT : null,
          updatedAt: now,
        });
        if (!isChanged) {
          throw new Error(MEETING_DELETED_LINE);
        }
        return isKept;
      },
      commit: () => undefined,
    });
    await get().loadMeetingPage({ meetingId, now });
    await get().loadMeetings({ now });
    return result;
  };
};
