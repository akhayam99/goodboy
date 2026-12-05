import type { CalendarEvent, CalendarRoleEntry } from '@goodboy/types';
import { calendarRoleOf } from './calendarRoleOf';

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
};

export const cancelledEventsOf = ({ events, roles }: Params): ReadonlyArray<CalendarEvent> =>
  events.filter((event) => {
    if (event.status !== 'cancelled') {
      return false;
    }
    const role = calendarRoleOf({ roles, sourceId: event.sourceId, calendarId: event.calendarId });
    return role === 'show' || role === 'focus';
  });
