import type { CalendarEvent } from '@goodboy/types';
import { meetingKeyOf } from './meetingKeyOf';
import type { MeetingState } from './meetingStateOf';

type Params = {
  readonly list: ReadonlyArray<MeetingState> | null;
  readonly event: CalendarEvent;
};

export const meetingStateForEventOf = ({ list, event }: Params): MeetingState | null => {
  const key = meetingKeyOf({ event });
  return (
    list?.find(
      ({ meeting }) =>
        meeting.sourceId === key.sourceId &&
        meeting.eventUid === key.eventUid &&
        meeting.occurrenceDate === key.occurrenceDate,
    ) ?? null
  );
};
