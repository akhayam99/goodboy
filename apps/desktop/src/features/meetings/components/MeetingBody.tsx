import type { ReactNode } from 'react';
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
  readonly ask: ReactNode;
};

export const MeetingBody = ({ tab, detail, ask }: Props) => {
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
        {ask}
        <RemoveLines
          meetingId={meetingId}
          lines={detail.lines}
          speakers={detail.speakers}
          isLive={detail.state.isTranscribing}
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
          lines={detail.lines}
          speakers={detail.speakers}
        />
      ) : (
        <MeetingNotes meetingId={meetingId} notes={detail.notes} />
      )}
      {ask}
    </div>
  );
};
