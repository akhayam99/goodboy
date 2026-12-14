import { Button } from '@goodboy/ui';
import type { CalendarEvent } from '@goodboy/types';
import { actionButtonLookOf } from '../actions/actionButtonLookOf';
import { useCallChipRecorderStore } from '../calendar/chip/callChipRecorderStore';
import { isRecorderActive } from '../calendar/chip/isRecorderActive';
import { usePendingAction } from '../../shared/hooks/usePendingAction';
import { START_TRANSCRIBING_COPY } from './copy/startTranscribingCopy';
import { EventTranscriptLive } from './EventTranscriptLive';
import { useEventMeeting } from './hooks/useEventMeeting';
import { BLOCKED_LINE } from './meetingBarOf';
import { startEventTranscript } from './startEventTranscript';
import { useStartedMeetingStore } from './startedMeetingStore';

type Props = {
  readonly event: CalendarEvent;
  readonly size: 'xs' | 'sm';
  readonly isPrimary: boolean;
};

const START_KEY = 'start-event-transcript';

export const EventTranscript = ({ event, size, isPrimary }: Props) => {
  const state = useEventMeeting({ event });
  const started = useStartedMeetingStore((current) => current.byEventId[event.id] ?? null);
  const snapshot = useCallChipRecorderStore((current) => current.snapshot);
  const { pendingKeys, run } = usePendingAction();
  const meeting = state?.meeting ?? started;
  const isActive = snapshot !== null && isRecorderActive({ snapshot });
  const isOwn = meeting !== null && snapshot !== null && snapshot.meetingKey === meeting.id;

  if (meeting !== null && isActive && isOwn) {
    return (
      <EventTranscriptLive
        meeting={meeting}
        minutes={state?.transcriptMinutes ?? null}
        size={size}
      />
    );
  }

  const look = actionButtonLookOf({
    verb: START_TRANSCRIBING_COPY.startLabel,
    variant: isPrimary ? 'primary' : 'secondary',
  });
  const isConsenting = isOwn && snapshot.state === 'consenting';
  const isBlocked = isActive && !isOwn;

  return (
    <Button
      variant={look.variant}
      intent={look.intent}
      size={size}
      title={isBlocked ? BLOCKED_LINE : undefined}
      disabled={isBlocked || isConsenting}
      isBusy={pendingKeys.has(START_KEY)}
      data-event-transcript-start=""
      onClick={() =>
        void run({
          key: START_KEY,
          failureTitle: "Couldn't start transcribing",
          task: () => startEventTranscript({ event, now: Date.now() }),
        })
      }
    >
      {START_TRANSCRIBING_COPY.startLabel}
    </Button>
  );
};
