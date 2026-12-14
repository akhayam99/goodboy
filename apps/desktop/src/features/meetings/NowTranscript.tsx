import type { CalendarEvent } from '@goodboy/types';
import { useCallChipStore } from '../calendar/chip/callChipStore';
import { isEventJoinedOf } from '../calendar/chip/isEventJoinedOf';
import { EventTranscript } from './EventTranscript';
import { useActiveMeeting } from './hooks/useActiveMeeting';
import { isMeetingOfEvent } from './isMeetingOfEvent';

type Props = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly offeredId: string | null;
};

export const NowTranscript = ({ events, offeredId }: Props) => {
  const active = useActiveMeeting();
  const recording = events.find((event) => isMeetingOfEvent({ meeting: active, event }));
  const offered = offeredId === null ? undefined : events.find((event) => event.id === offeredId);
  const shown = recording ?? offered;
  const isJoined = useCallChipStore(({ state }) =>
    isEventJoinedOf({ state, eventId: shown?.id ?? null }),
  );

  if (shown === undefined) {
    return null;
  }
  return (
    <EventTranscript event={shown} size="xs" isPrimary={isJoined} canStart={shown === offered} />
  );
};
