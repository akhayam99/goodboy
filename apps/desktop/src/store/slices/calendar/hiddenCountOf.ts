import type { CalendarEvent, CalendarRoleEntry } from '@goodboy/types';
import { calendarRoleOf } from './calendarRoleOf';

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
};

export const hiddenCountOf = ({ events, roles }: Params): number =>
  events.filter(
    (event) =>
      event.status !== 'cancelled' &&
      calendarRoleOf({ roles, sourceId: event.sourceId, calendarId: event.calendarId }) === 'hide',
  ).length;
