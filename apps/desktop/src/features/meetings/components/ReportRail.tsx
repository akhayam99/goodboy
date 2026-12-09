import { SectionLabel, SkeletonText } from '@goodboy/ui';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import type { PrepareReportView } from '../hooks/usePrepareReport';
import { AskBox } from '../report/AskBox';
import { PrepareReportNote } from '../report/PrepareReportNote';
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
  const sections = report === null ? null : reportSectionsOfReport({ report });
  return (
    <aside
      aria-label="Report"
      data-meeting-report-rail=""
      className="flex min-w-0 flex-col gap-default @[960px]:sticky @[960px]:top-0"
    >
      <SectionLabel label="Report" headingLevel={2} />
      {lines.length === 0 ? null : (
        <>
          <AskBox prepare={prepare} />
          <PrepareReportNote report={prepare} lines={lines} speakers={speakers} />
        </>
      )}
      {prepare.isBusy ? <SkeletonText lines={4} label="Writing the report" /> : null}
      {report === null || prepare.isBusy ? null : sections === null ? (
        <ReportTab meetingId={meetingId} report={report} />
      ) : (
        <ReportSections meetingId={meetingId} report={report} sections={sections} />
      )}
    </aside>
  );
};
