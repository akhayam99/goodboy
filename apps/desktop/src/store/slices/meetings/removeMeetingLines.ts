import type { MeetingId } from '@goodboy/types';
import { reportCommands, type LineTarget } from '../../../features/meetings/report/reportCommands';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly meetingId: MeetingId;
  readonly target: LineTarget;
  readonly now: number;
};

export const removeMeetingLines = ({ get }: SliceDeps) => {
  return async ({ meetingId, target, now }: Params): Promise<CommitResult<number>> => {
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't remove the lines",
      target: {},
      step: () => reportCommands.removeLines({ meetingId, target }),
      commit: () => undefined,
    });
    await get().loadMeetingPage({ meetingId, now });
    await get().loadMeetings({ now });
    return result;
  };
};
