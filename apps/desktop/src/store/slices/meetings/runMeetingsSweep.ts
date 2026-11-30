import {
  deleteMeetingIfExpired,
  listMeetingTextFacts,
  listMeetingsInRange,
} from '@goodboy/db/meetings';
import { tauriDatabase } from '../../../shared/lib/db';
import { DAY_MS, sweepPlanOf } from '../../../features/meetings/retentionOf';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { readRetentionDays } from './readRetentionDays';
import { refreshMeetings } from './refreshMeetings';
import { removeMeetings } from './removeMeetings';

type Params = {
  readonly now: number;
};

export const runMeetingsSweep = ({ get }: SliceDeps) => {
  return async ({ now }: Params): Promise<CommitResult<number>> => {
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't remove old transcripts",
      target: {},
      step: async () => {
        const retentionDays = await readRetentionDays({ get });
        const [meetings, facts] = await Promise.all([
          listMeetingsInRange({ db: tauriDatabase, from: 0, to: Number.MAX_SAFE_INTEGER }),
          listMeetingTextFacts({ db: tauriDatabase }),
        ]);
        const plan = sweepPlanOf({ meetings, facts, retentionDays, now });
        return removeMeetings({
          meetingIds: plan.expired,
          remove: ({ meetingId }) =>
            deleteMeetingIfExpired({
              db: tauriDatabase,
              meetingId,
              now,
              retentionMs: retentionDays * DAY_MS,
            }),
        });
      },
      commit: () => undefined,
    });
    await refreshMeetings({ get, now });
    await get().notifyMeetingWarnings();
    return result;
  };
};
