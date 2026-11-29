import type { CalendarEvent } from '@goodboy/types';
import type { MeetingMark } from './meetingMarksOf';
import { meetingStateForEventOf } from './meetingStateForEventOf';
import type { MeetingState } from './meetingStateOf';

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly list: ReadonlyArray<MeetingState> | null;
};

export const eventMarksOf = ({
  events,
  list,
}: Params): ReadonlyMap<string, ReadonlyArray<MeetingMark>> => {
  const marked = new Map<string, ReadonlyArray<MeetingMark>>();
  if (list === null || list.length === 0) {
    return marked;
  }
  for (const event of events) {
    const marks = meetingStateForEventOf({ list, event })?.marks ?? [];
    if (marks.length > 0) {
      marked.set(event.id, marks);
    }
  }
  return marked;
};
