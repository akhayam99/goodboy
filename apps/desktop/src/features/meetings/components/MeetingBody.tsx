import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { ReportTab } from '../report/ReportTab';
import { MeetingNotes } from './MeetingNotes';
import { MeetingTranscript } from './MeetingTranscript';
import { RemoveLines } from './transcript/RemoveLines';

export type MeetingTab = 'notes' | 'transcript' | 'report';

type Props = {
  readonly tab: MeetingTab;
  readonly detail: MeetingPageDetail;
};

export const MeetingBody = ({ tab, detail }: Props) => {
  const meetingId = detail.state.meeting.id;
  if (tab === 'transcript') {
    return (
      <div className="flex min-w-0 flex-col gap-4">
        <MeetingTranscript lines={detail.lines} speakers={detail.speakers} />
        <RemoveLines
          meetingId={meetingId}
          lines={detail.lines}
          speakers={detail.speakers}
          isLive={detail.state.isTranscribing}
        />
      </div>
    );
  }
  if (tab === 'report') {
    return (
      <ReportTab
        meetingId={meetingId}
        report={detail.report}
        lines={detail.lines}
        speakers={detail.speakers}
      />
    );
  }
  return <MeetingNotes meetingId={meetingId} notes={detail.notes} />;
};
