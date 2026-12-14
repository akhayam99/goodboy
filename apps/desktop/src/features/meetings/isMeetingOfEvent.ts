import type { CalendarEvent, Meeting } from '@goodboy/types';
import { meetingKeyOf } from './meetingKeyOf';

type Params = {
  readonly meeting: Meeting | null;
  readonly event: CalendarEvent;
};

export const isMeetingOfEvent = ({ meeting, event }: Params): boolean => {
  if (meeting === null) {
    return false;
  }
  const key = meetingKeyOf({ event });
  return (
    meeting.sourceId === key.sourceId &&
    meeting.eventUid === key.eventUid &&
    meeting.occurrenceDate === key.occurrenceDate
  );
};
