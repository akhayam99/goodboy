import { useAppStore } from '../../../store';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { MeetingNotes } from './MeetingNotes';
import { MeetingReportTab } from './MeetingReportTab';
import { MeetingTranscript } from './MeetingTranscript';
import { speakerInviteesOf } from './transcript/speakerInviteesOf';

export type MeetingTab = 'notes' | 'transcript' | 'report';

type Props = {
  readonly tab: MeetingTab;
  readonly detail: MeetingPageDetail;
};

export const MeetingBody = ({ tab, detail }: Props) => {
  const events = useAppStore((state) => state.calendarDay?.events);
  if (tab === 'transcript') {
    return (
      <MeetingTranscript
        meeting={detail.state.meeting}
        lines={detail.lines}
        speakers={detail.speakers}
        invitees={speakerInviteesOf({ events: events ?? [], meeting: detail.state.meeting })}
      />
    );
  }
  if (tab === 'report') {
    return <MeetingReportTab report={detail.report} />;
  }
  return <MeetingNotes meetingId={detail.state.meeting.id} notes={detail.notes} />;
};
