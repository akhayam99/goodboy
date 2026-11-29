import type { CalendarEvent, MeetingKey } from '@goodboy/types';

type Params = {
  readonly event: CalendarEvent;
};

export const meetingKeyOf = ({ event }: Params): MeetingKey => ({
  sourceId: event.sourceId,
  eventUid: event.uid,
  occurrenceDate: event.start,
});
