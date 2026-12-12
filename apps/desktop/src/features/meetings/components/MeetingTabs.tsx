import { useState } from 'react';
import { EmptyLine, PageTabs, type PageTabOption } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import type { PrepareReportView } from '../hooks/usePrepareReport';
import { REPORT_COPY } from '../report/reportCopy';
import { MeetingNotes } from './MeetingNotes';
import { MeetingTranscriptSection } from './MeetingTranscriptSection';
import { ReportRail } from './ReportRail';

type MeetingTab = 'report' | 'notes' | 'transcript';

type Props = {
  readonly meetingId: MeetingId;
  readonly detail: MeetingPageDetail;
  readonly prepare: PrepareReportView;
};

const LABELS = {
  report: 'Report',
  notes: 'Notes',
  transcript: 'Transcript',
} as const satisfies Record<MeetingTab, string>;

export const MeetingTabs = ({ meetingId, detail, prepare }: Props) => {
  const [tab, setTab] = useState<MeetingTab>('report');
  const noteCount = detail.notes.length;
  const options: ReadonlyArray<PageTabOption<MeetingTab>> = [
    { value: 'report', label: LABELS.report },
    { value: 'notes', label: LABELS.notes, ...(noteCount > 0 && { badge: noteCount }) },
    { value: 'transcript', label: LABELS.transcript },
  ];
  return (
    <div data-meeting-tabs="" className="flex min-w-0 flex-col gap-default">
      <PageTabs ariaLabel="Meeting" value={tab} options={options} onChange={setTab} />
      <div role="tabpanel" aria-label={LABELS.report} hidden={tab !== 'report'}>
        {detail.lines.length === 0 && detail.report === null ? (
          <EmptyLine>{REPORT_COPY.noTranscriptLine}</EmptyLine>
        ) : (
          <ReportRail detail={detail} prepare={prepare} />
        )}
      </div>
      <div role="tabpanel" aria-label={LABELS.notes} hidden={tab !== 'notes'}>
        <MeetingNotes meetingId={meetingId} notes={detail.notes} />
      </div>
      <div role="tabpanel" aria-label={LABELS.transcript} hidden={tab !== 'transcript'}>
        {tab === 'transcript' ? <MeetingTranscriptSection detail={detail} /> : null}
      </div>
    </div>
  );
};
