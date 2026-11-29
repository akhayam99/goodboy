import { deleteMeeting } from '@goodboy/db/meetings';
import type { MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly meetingIds: ReadonlyArray<MeetingId>;
};

export const removeMeetings = async ({ meetingIds }: Params): Promise<number> => {
  let removed = 0;
  for (const meetingId of meetingIds) {
    if (await deleteMeeting({ db: tauriDatabase, meetingId })) {
      removed += 1;
    }
  }
  return removed;
};
