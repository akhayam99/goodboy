import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { MeetingNotes } from './MeetingNotes';
import { MeetingReportTab } from './MeetingReportTab';
import { MeetingTranscript } from './MeetingTranscript';

export type MeetingTab = 'notes' | 'transcript' | 'report';

type Props = {
  readonly tab: MeetingTab;
  readonly detail: MeetingPageDetail;
};

export const MeetingBody = ({ tab, detail }: Props) => {
  if (tab === 'transcript') {
    return <MeetingTranscript lines={detail.lines} speakers={detail.speakers} />;
  }
  if (tab === 'report') {
    return <MeetingReportTab report={detail.report} />;
  }
  return <MeetingNotes meetingId={detail.state.meeting.id} notes={detail.notes} />;
};
