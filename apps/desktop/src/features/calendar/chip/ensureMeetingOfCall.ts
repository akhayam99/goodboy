import { ensureMeeting } from '@goodboy/db/meetings';
import { brandId, type Meeting, type MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { useAppStore } from '../../../store';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../../store/runtime/state-writes/commitAfterConfirm';
import type { ChipCall } from './callChipTypes';
import { findRejoinMeeting } from './findRejoinMeeting';
import { isAdHocMeetingOf } from './isAdHocMeetingOf';

type Params = {
  readonly call: ChipCall;
  readonly now: number;
};

export const ensureMeetingOfCall = ({ call, now }: Params): Promise<CommitResult<Meeting>> =>
  commitAfterConfirm({
    get: useAppStore.getState,
    failureTitle: "Couldn't start transcribing",
    target: {},
    step: async () => {
      const earlier = await findRejoinMeeting({ call, now });
      if (earlier !== null) {
        return earlier;
      }
      return ensureMeeting({
        db: tauriDatabase,
        meeting: {
          ...call.key,
          id: brandId<MeetingId>({ value: crypto.randomUUID() }),
          titleSnapshot: call.title,
          startAt: call.start,
          endAt: isAdHocMeetingOf({ meeting: call.key }) ? Math.max(call.start, now) : call.end,
          createdAt: now,
          updatedAt: now,
        },
      });
    },
    commit: () => undefined,
  });
