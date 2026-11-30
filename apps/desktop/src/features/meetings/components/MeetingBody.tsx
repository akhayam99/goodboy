import { useAppStore } from '../../../store';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { ReportTab } from '../report/ReportTab';
import type { PrepareReportView } from '../hooks/usePrepareReport';
import { MeetingNotes } from './MeetingNotes';
import { MeetingTranscript } from './MeetingTranscript';
import { speakerInviteesOf } from './transcript/speakerInviteesOf';

export type MeetingTab = 'notes' | 'transcript' | 'report';

type Props = {
  readonly tab: MeetingTab;
  readonly detail: MeetingPageDetail;
  readonly prepare: PrepareReportView;
};

export const MeetingBody = ({ tab, detail, prepare }: Props) => {
  const meetingId = detail.state.meeting.id;
  const events = useAppStore((state) => state.calendarDay?.events);
  if (tab === 'transcript') {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        <MeetingTranscript
          meeting={detail.state.meeting}
          lines={detail.lines}
          speakers={detail.speakers}
          invitees={speakerInviteesOf({ events: events ?? [], meeting: detail.state.meeting })}
        />
      </div>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {tab === 'report' ? (
        <ReportTab
          meetingId={meetingId}
          report={detail.report}
          prepare={prepare}
          lines={detail.lines}
          speakers={detail.speakers}
        />
      ) : (
        <MeetingNotes meetingId={meetingId} notes={detail.notes} />
      )}
    </div>
  );
};
