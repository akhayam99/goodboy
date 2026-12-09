import type { CalendarEvent, Meeting } from '@goodboy/types';
import { isAdHocMeetingOf } from './chip/isAdHocMeetingOf';
import { meetingKeyOf } from '../meetings/meetingKeyOf';

type Params = {
  readonly meeting: Meeting;
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly taken: ReadonlyArray<Meeting>;
};

type OverlapParams = {
  readonly meeting: Meeting;
  readonly event: CalendarEvent;
};

const overlapOf = ({ meeting, event }: OverlapParams): number =>
  Math.min(meeting.endAt, event.end) - Math.max(meeting.startAt, event.start);

type TakenParams = {
  readonly event: CalendarEvent;
  readonly taken: ReadonlyArray<Meeting>;
};

const isTakenOf = ({ event, taken }: TakenParams): boolean => {
  const key = meetingKeyOf({ event });
  return taken.some(
    (entry) =>
      entry.sourceId === key.sourceId &&
      entry.eventUid === key.eventUid &&
      entry.occurrenceDate === key.occurrenceDate,
  );
};

export const overlapEventOf = ({ meeting, events, taken }: Params): CalendarEvent | null => {
  if (!isAdHocMeetingOf({ meeting })) {
    return null;
  }
  const length = meeting.endAt - meeting.startAt;
  if (length <= 0) {
    return null;
  }
  let best: CalendarEvent | null = null;
  let bestOverlap = 0;
  for (const event of events) {
    if (event.isAllDay || event.isBusyOnly || event.status === 'cancelled') {
      continue;
    }
    if (isTakenOf({ event, taken })) {
      continue;
    }
    const overlap = overlapOf({ meeting, event });
    if (overlap * 2 >= length && overlap > bestOverlap) {
      best = event;
      bestOverlap = overlap;
    }
  }
  return best;
};
