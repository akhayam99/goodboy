import { useAppStore } from '../../../store';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { ReportTab } from '../report/ReportTab';
import { MeetingNotes } from './MeetingNotes';
import { MeetingTranscript } from './MeetingTranscript';
import { RemoveLines } from './transcript/RemoveLines';
import { speakerInviteesOf } from './transcript/speakerInviteesOf';

export type MeetingTab = 'notes' | 'transcript' | 'report';

type Props = {
  readonly tab: MeetingTab;
  readonly detail: MeetingPageDetail;
};

export const MeetingBody = ({ tab, detail }: Props) => {
  const meetingId = detail.state.meeting.id;
  const events = useAppStore((state) => state.calendarDay?.events);
  if (tab === 'transcript') {
    return (
      <div className="flex min-w-0 flex-col gap-4">
        <MeetingTranscript
          meeting={detail.state.meeting}
          lines={detail.lines}
          speakers={detail.speakers}
          invitees={speakerInviteesOf({ events: events ?? [], meeting: detail.state.meeting })}
        />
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
