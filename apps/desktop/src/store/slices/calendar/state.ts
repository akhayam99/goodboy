import type {
  CalendarEvent,
  CalendarRange,
  CalendarRoleEntry,
  CalendarSource,
  CalendarSourceFailure,
  Reminder,
  WorkspaceId,
} from '@goodboy/types';
import { meetingsInitialState, type MeetingsState } from '../meetings/state';

export type CalendarDay = Readonly<{
  range: CalendarRange;
  events: ReadonlyArray<CalendarEvent>;
  hiddenCount: number;
  failedSources: ReadonlyArray<CalendarSourceFailure>;
}>;

export type CalendarState = {
  readonly calendarSources: ReadonlyArray<CalendarSource>;
  readonly calendarRoles: ReadonlyArray<CalendarRoleEntry>;
  readonly calendarDay: CalendarDay | null;
  readonly calendarShownDay: number | null;
  readonly calendarSourcesError: string | null;
  readonly calendarEventsError: string | null;
  readonly calendarReminders: Readonly<Record<WorkspaceId, ReadonlyArray<Reminder>>>;
};

export const calendarInitialState: CalendarState & MeetingsState = {
  ...meetingsInitialState,
  calendarSources: [],
  calendarRoles: [],
  calendarDay: null,
  calendarShownDay: null,
  calendarSourcesError: null,
  calendarEventsError: null,
  calendarReminders: {},
};
