import { Button } from '@goodboy/ui';
import type { CalendarEvent } from '@goodboy/types';
import { actionButtonLookOf } from '../actions/actionButtonLookOf';
import { useCallChipRecorderStore } from '../calendar/chip/callChipRecorderStore';
import { isRecorderActive } from '../calendar/chip/isRecorderActive';
import { usePendingAction } from '../../shared/hooks/usePendingAction';
import { START_TRANSCRIBING_COPY } from './copy/startTranscribingCopy';
import { EventTranscriptLive } from './EventTranscriptLive';
import { useActiveMeeting } from './hooks/useActiveMeeting';
import { useEventMeeting } from './hooks/useEventMeeting';
import { isMeetingOfEvent } from './isMeetingOfEvent';
import { BLOCKED_LINE } from './meetingBarOf';
import { startEventTranscript } from './startEventTranscript';

type Props = {
  readonly event: CalendarEvent;
  readonly size: 'xs' | 'sm';
  readonly isPrimary: boolean;
  readonly canStart: boolean;
};

const START_KEY = 'start-event-transcript';

export const EventTranscript = ({ event, size, isPrimary, canStart }: Props) => {
  const state = useEventMeeting({ event });
  const active = useActiveMeeting();
  const snapshot = useCallChipRecorderStore((current) => current.snapshot);
  const { pendingKeys, run } = usePendingAction();
  const isActive = snapshot !== null && isRecorderActive({ snapshot });
  const isOwn = isActive && isMeetingOfEvent({ meeting: active, event });

  if (active !== null && isOwn) {
    return (
      <EventTranscriptLive
        meeting={active}
        minutes={state?.transcriptMinutes ?? null}
        size={size}
      />
    );
  }

  if (!canStart) {
    return null;
  }

  const look = actionButtonLookOf({
    verb: START_TRANSCRIBING_COPY.startLabel,
    variant: isPrimary ? 'primary' : 'secondary',
  });
  const isConsenting =
    snapshot?.state === 'consenting' && snapshot.meetingKey === state?.meeting.id;
  const isBlocked = isActive;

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
