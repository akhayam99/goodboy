import type { CalendarEvent, Meeting } from '@goodboy/types';
import type { CommitResult } from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly event: CalendarEvent;
  readonly now: number;
};

export const viewMeetingOfEvent = ({ get }: SliceDeps) => {
  return async ({ event, now }: Params): Promise<CommitResult<Meeting>> => {
    const result = await get().ensureEventMeeting({ event, now });
    if (result.isOk) {
      await get().viewMeeting({ meetingId: result.value.id });
    }
    return result;
  };
};
