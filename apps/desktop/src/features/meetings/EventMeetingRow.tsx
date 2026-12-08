import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { CalendarEvent } from '@goodboy/types';
import { MeetingChips } from './components/MeetingChips';
import { useEventMeeting } from './hooks/useEventMeeting';
import { meetingChipsOf } from './meetingChipsOf';
import { openEventMeeting } from './openEventMeeting';
import { EventPrepareReport } from './report/EventPrepareReport';

type Props = {
  readonly event: CalendarEvent;
  readonly isReportFilled: boolean;
};

export const EventMeetingRow = ({ event, isReportFilled }: Props) => {
  const state = useEventMeeting({ event });
  const [isOpening, setIsOpening] = useState(false);
  const canPrepare = state !== null && state.transcriptMinutes !== null && !state.isTranscribing;

  const open = async (): Promise<void> => {
    setIsOpening(true);
    try {
      await openEventMeeting({ event, now: Date.now() });
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <div data-event-meeting="" className="flex min-w-0 flex-col gap-tight">
      {state === null ? null : <MeetingChips chips={meetingChipsOf({ state })} />}
      {canPrepare ? (
        <EventPrepareReport meetingId={state.meeting.id} isFilled={isReportFilled} />
      ) : null}
      <Button
        size="sm"
        variant="secondary"
        className="self-start"
        isBusy={isOpening}
        busyLabel="Opening meeting"
        onClick={() => void open()}
      >
        Open meeting
      </Button>
    </div>
  );
};
