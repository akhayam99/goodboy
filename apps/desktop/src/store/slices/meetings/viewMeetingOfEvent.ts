import { ensureMeeting } from '@goodboy/db/meetings';
import { brandId, type CalendarEvent, type Meeting, type MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { meetingKeyOf } from '../../../features/meetings/meetingKeyOf';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly event: CalendarEvent;
  readonly now: number;
};

export const viewMeetingOfEvent = ({ get }: SliceDeps) => {
  return async ({ event, now }: Params): Promise<CommitResult<Meeting>> => {
    const key = meetingKeyOf({ event });
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't open this meeting",
      target: {},
      step: () =>
        ensureMeeting({
          db: tauriDatabase,
          meeting: {
            ...key,
            id: brandId<MeetingId>({ value: crypto.randomUUID() }),
            titleSnapshot: event.title,
            startAt: event.start,
            endAt: event.end,
            canAskRead: false,
            keepUntil: null,
            createdAt: now,
            updatedAt: now,
          },
        }),
      commit: () => undefined,
    });
    if (result.isOk) {
      await get().viewMeeting({ meetingId: result.value.id, now });
    }
    return result;
  };
};
