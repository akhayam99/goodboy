import type { MeetingId, MeetingRemovedLines } from '@goodboy/types';
import { meetingRecorderCommands } from '../../../features/meeting-recorder/meetingRecorderCommands';
import { TRANSCRIPT_LINE_COPY } from '../../../features/meetings/copy/transcriptLineCopy';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { MEETING_BUSY_LINE } from './meetingsErrors';
import { refreshMeetings } from './refreshMeetings';

type Params = {
  readonly meetingId: MeetingId;
  readonly lineIds: ReadonlyArray<string>;
};

export const removeMeetingLines = ({ get }: SliceDeps) => {
  return async ({
    meetingId,
    lineIds,
  }: Params): Promise<CommitResult<MeetingRemovedLines | null>> => {
    const result = await commitAfterConfirm({
      get,
      failureTitle: TRANSCRIPT_LINE_COPY.failureTitle,
      target: {},
      step: async () => {
        const outcome = await meetingRecorderCommands.removeLines({ meetingId, lineIds });
        if (outcome.status === 'busy') {
          throw new Error(MEETING_BUSY_LINE);
        }
        return outcome.status === 'removed' ? outcome.removed : null;
      },
      commit: () => undefined,
    });
    await refreshMeetings({ get });
    return result;
  };
};
