import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { useAppStore } from '../../../store';
import { MeetingTranscript } from './MeetingTranscript';
import { speakerInviteesOf } from './transcript/speakerInviteesOf';

type Props = {
  readonly detail: MeetingPageDetail;
};

export const MeetingTranscriptSection = ({ detail }: Props) => {
  const events = useAppStore((state) => state.calendarDay?.events);
  return (
    <MeetingTranscript
      meeting={detail.state.meeting}
      lines={detail.lines}
      speakers={detail.speakers}
      captures={detail.captures}
      isTranscribing={detail.state.isTranscribing}
      invitees={speakerInviteesOf({ events: events ?? [], meeting: detail.state.meeting })}
    />
  );
};
