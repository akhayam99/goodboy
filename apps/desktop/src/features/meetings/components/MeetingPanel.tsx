import { SectionLabel } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { isOffered } from '../../../shared/platform/isOffered';
import { ModelStatusLine } from '../../transcribe/ModelStatusLine';
import type { PrepareReportView } from '../hooks/usePrepareReport';
import { MeetingDeleted } from './MeetingDeleted';
import { MeetingMerge } from './MeetingMerge';
import { MeetingNotes } from './MeetingNotes';
import { MeetingTabs } from './MeetingTabs';
import { MeetingTranscriptSection } from './MeetingTranscriptSection';
import { ReportRail } from './ReportRail';

type Props = {
  readonly meetingId: MeetingId;
  readonly detail: MeetingPageDetail | null;
  readonly isDeleted: boolean;
  readonly prepare: PrepareReportView;
  readonly layout: 'columns' | 'tabs';
};

export const MeetingPanel = ({ meetingId, detail, isDeleted, prepare, layout }: Props) => (
  <div data-meeting-page={meetingId} className="flex min-w-0 flex-col gap-section">
    {isOffered({ thing: 'transcripts' }) ? <ModelStatusLine /> : null}
    {isDeleted ? <MeetingDeleted meetingId={meetingId} /> : null}
    {detail === null ? null : <MeetingMerge meetingId={meetingId} />}
    {detail !== null && layout === 'tabs' ? (
      <MeetingTabs meetingId={meetingId} detail={detail} prepare={prepare} />
    ) : null}
    {detail !== null && layout === 'columns' ? (
      <div className="flex min-w-0 flex-col gap-section @[960px]:grid @[960px]:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] @[960px]:items-start">
        <div className="flex min-w-0 flex-col gap-default @[960px]:sticky @[960px]:top-0 @[960px]:col-start-2 @[960px]:row-start-1">
          <SectionLabel label="Report" headingLevel={2} />
          <ReportRail detail={detail} prepare={prepare} />
        </div>
        <div className="flex min-w-0 flex-col gap-section @[960px]:col-start-1 @[960px]:row-start-1">
          <section className="flex min-w-0 flex-col gap-default">
            <SectionLabel label="Notes" headingLevel={2} />
            <MeetingNotes meetingId={meetingId} notes={detail.notes} />
          </section>
          <section className="flex min-w-0 flex-col gap-default">
            <SectionLabel label="Transcript" headingLevel={2} />
            <MeetingTranscriptSection detail={detail} />
          </section>
        </div>
      </div>
    ) : null}
  </div>
);
