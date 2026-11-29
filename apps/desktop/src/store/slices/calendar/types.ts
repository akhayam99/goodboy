import type {
  CalendarEvent,
  CalendarEventsRequest,
  CalendarList,
  CalendarRange,
  CalendarRoleEntry,
  CalendarSource,
  CalendarSourceId,
} from '@goodboy/types';

export type ListCalendarEvents = (
  request: CalendarEventsRequest,
) => Promise<CalendarList<CalendarEvent>>;

export type LoadCalendarEventsParams = {
  readonly range: CalendarRange;
  readonly listEvents: ListCalendarEvents;
};

export type ShowCalendarDayParams = {
  readonly day: number | null;
};

export type AddCalendarSourceParams = {
  readonly source: CalendarSource;
};

export type RemoveCalendarSourceParams = {
  readonly sourceId: CalendarSourceId;
};

export type SetCalendarRoleParams = {
  readonly entry: CalendarRoleEntry;
};
