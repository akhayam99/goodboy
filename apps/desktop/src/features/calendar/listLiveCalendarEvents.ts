import type { CalendarEvent, CalendarEventsRequest, CalendarList } from '@goodboy/types';
import { listCalendarEvents } from './listCalendarEvents';

export const listLiveCalendarEvents = async ({
  sources,
  from,
  to,
}: CalendarEventsRequest): Promise<CalendarList<CalendarEvent>> => {
  const listed = await listCalendarEvents({ sources, from, to });
  return { ...listed, items: listed.items.filter((event) => event.status !== 'cancelled') };
};
