import type { Meeting, MeetingId, MeetingTranscriptLine } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { MeetingPageDetail } from '../../../../store/slices/meetings/state';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { formatDateTime } from '../../../../shared/utils/time/formatDateTime';
import { useMeetingPageRefresh } from '../useMeetingPageRefresh';
import { usePrepareReport, type PrepareReportView } from '../usePrepareReport';

type Params = {
  readonly meetingId: MeetingId;
};

type MeetingDetailView = {
  readonly detail: MeetingPageDetail | null;
  readonly meeting: Meeting | null;
  readonly isDeleted: boolean;
  readonly prepare: PrepareReportView;
  readonly meta: string | undefined;
  readonly minutes: number;
};

const NO_LINES: ReadonlyArray<MeetingTranscriptLine> = [];

export const useMeetingDetail = ({ meetingId }: Params): MeetingDetailView => {
  useMeetingPageRefresh({ meetingId });
  const page = useAppStore((state) => state.meetingPage);
  const detail = page?.meetingId === meetingId && page.status === 'ready' ? page.detail : null;
  const isDeleted = page?.meetingId === meetingId && page.status === 'deleted';
  const prepare = usePrepareReport({
    meetingId,
    lines: detail?.lines ?? NO_LINES,
    report: detail?.report ?? null,
  });
  const meeting = detail?.state.meeting ?? null;
  const meta =
    meeting === null
      ? undefined
      : joinFacts({
          facts: [
            formatDateTime({ at: meeting.startAt }),
            detail?.state.transcriptMinutes === null
              ? null
              : `${detail?.state.transcriptMinutes ?? 0} min transcript`,
          ],
        });
  return {
    detail,
    meeting,
    isDeleted,
    prepare,
    meta,
    minutes: detail?.state.transcriptMinutes ?? 0,
  };
};
