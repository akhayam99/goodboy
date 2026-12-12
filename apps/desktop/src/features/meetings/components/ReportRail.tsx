import { useState } from 'react';
import { FieldError, SkeletonText } from '@goodboy/ui';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { useIsCallLive } from '../hooks/useIsCallLive';
import type { PrepareReportView } from '../hooks/usePrepareReport';
import { AskBox } from '../report/AskBox';
import { ReportDisclosure } from '../report/ReportDisclosure';
import { REPORT_COPY } from '../report/reportCopy';
import { ReportMeta } from '../report/ReportMeta';
import { ReportSections } from '../report/ReportSections';
import { ReportTab } from '../report/ReportTab';
import { reportSectionsOfReport } from '../report/reportSectionsOfReport';

type Props = {
  readonly detail: MeetingPageDetail;
  readonly prepare: PrepareReportView;
};

export const ReportRail = ({ detail, prepare }: Props) => {
  const { report, lines, speakers } = detail;
  const meetingId = detail.state.meeting.id;
  const [isWritingAgain, setIsWritingAgain] = useState(false);
  const isCallLive = useIsCallLive({ meetingId });
  const sections = report === null ? null : reportSectionsOfReport({ report });
  const isFailed = prepare.hasWriteFailed && !prepare.isBusy;
  const isAsking = lines.length > 0 && (report === null || isWritingAgain || isFailed);
  const isReportShown = report !== null && !prepare.isBusy;
  return (
    <aside
      aria-label="Report"
      data-meeting-report-rail=""
      className="flex min-w-0 flex-col gap-default"
    >
      {report === null ? null : (
        <ReportMeta
          report={report}
          prepare={prepare}
          isAsking={isAsking}
          onWriteAgain={() => setIsWritingAgain(true)}
        />
      )}
      {isAsking ? (
        <>
          <AskBox
            prepare={prepare}
            isQuiet={isCallLive}
            onWritten={() => setIsWritingAgain(false)}
          />
          <ReportDisclosure prepare={prepare} lines={lines} speakers={speakers} />
        </>
      ) : null}
      {prepare.isBusy ? <SkeletonText lines={4} label="Writing the report" /> : null}
      <FieldError
        id="report-undo-problem"
        error={prepare.hasWriteFailed || prepare.isBusy ? null : prepare.problem}
      />
      {isReportShown && isFailed ? (
        <p className="text-meta text-muted-foreground">{REPORT_COPY.keptLine}</p>
      ) : null}
      {isReportShown && sections === null ? (
        <ReportTab meetingId={meetingId} report={report} />
      ) : null}
      {isReportShown && sections !== null ? (
        <ReportSections meetingId={meetingId} sections={sections} />
      ) : null}
    </aside>
  );
};
