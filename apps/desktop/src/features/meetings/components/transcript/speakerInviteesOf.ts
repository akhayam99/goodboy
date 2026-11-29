import type { CalendarEvent, Meeting } from '@goodboy/types';

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly meeting: Meeting;
};

export const speakerInviteesOf = ({ events, meeting }: Params): ReadonlyArray<string> => {
  const event = events.find(
    (candidate) =>
      candidate.sourceId === meeting.sourceId &&
      candidate.uid === meeting.eventUid &&
      candidate.start === meeting.occurrenceDate,
  );
  if (event === undefined) {
    return [];
  }
  const names = event.attendees
    .map((attendee) => attendee.name.trim())
    .filter((name) => name !== '');
  return [...new Set(names)];
};
