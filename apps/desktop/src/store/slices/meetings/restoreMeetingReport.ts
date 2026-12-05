import { readMeetingReport, saveMeetingReport } from '@goodboy/db/meetings';
import type { MeetingId, MeetingReport } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly meetingId: MeetingId;
  readonly report: MeetingReport;
  readonly replacedAt: number;
};

export const restoreMeetingReport = ({ get }: SliceDeps) => {
  return async ({
    meetingId,
    report,
    replacedAt,
  }: Params): Promise<CommitResult<MeetingReport | null>> => {
    const result = await commitAfterConfirm<MeetingReport | null>({
      get,
      failureTitle: "Couldn't undo the report",
      target: {},
      step: async () => {
        const db = tauriDatabase;
        const current = await readMeetingReport({ db, meetingId });
        if (current === null || current.updatedAt !== replacedAt) {
          return null;
        }
        await saveMeetingReport({ db, report });
        return report;
      },
      commit: () => undefined,
    });
    await get().loadMeetingPage({ meetingId });
    return result;
  };
};
