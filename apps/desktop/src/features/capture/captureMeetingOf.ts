import type { CalendarEvent } from '@goodboy/types';
import type { CaptureMeeting } from '../../store/slices/capture/types';

type Params = {
  readonly event: CalendarEvent;
};

export const captureMeetingOf = ({ event }: Params): CaptureMeeting => ({
  sourceId: event.sourceId,
  eventUid: event.uid,
  occurrenceDate: event.start,
  title: event.title,
  startAt: event.start,
  endAt: event.end,
});
