import { Button } from '@goodboy/ui';
import type { CalendarEvent } from '@goodboy/types';
import { useEventMeeting } from '../hooks/useEventMeeting';
import { meetingChipsOf } from '../meetingChipsOf';
import { openMeetingPage } from '../openMeetingPage';
import { MeetingChips } from './MeetingChips';

type Props = {
  readonly event: CalendarEvent;
};

export const EventMeetingRow = ({ event }: Props) => {
  const state = useEventMeeting({ event });
  return (
    <div data-event-meeting="" className="flex min-w-0 flex-col gap-2">
      {state === null ? null : <MeetingChips chips={meetingChipsOf({ state })} />}
      <Button
        size="sm"
        variant="secondary"
        className="self-start"
        onClick={() => void openMeetingPage({ event })}
      >
        Open meeting
      </Button>
    </div>
  );
};
