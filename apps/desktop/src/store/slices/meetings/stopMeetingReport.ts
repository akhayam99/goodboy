import type { MeetingId } from '@goodboy/types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { reportCommands } from '../../../features/meetings/report/reportCommands';
import type { SliceDeps } from '../../slice-types';
import { activeReportRuns, reportWrites } from './prepareMeetingReport';

type Params = {
  readonly meetingId: MeetingId;
};

export const stopMeetingReport = ({ get }: SliceDeps) => {
  return async ({ meetingId }: Params): Promise<void> => {
    reportWrites.cancel({ key: `meeting-report:${meetingId}` });
    const runId = activeReportRuns.get(meetingId);
    if (runId === undefined) {
      return;
    }
    activeReportRuns.delete(meetingId);
    await reportCommands.cancel({ runId }).catch((error: unknown) =>
      get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't stop the report",
        error,
      }),
    );
  };
};
