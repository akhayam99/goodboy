import type {
  CalendarEvent,
  CalendarRange,
  CalendarRoleEntry,
  CalendarSource,
  CalendarSourceFailure,
} from '@goodboy/types';
import { meetingsInitialState, type MeetingsState } from '../meetings/state';
import { captureInitialState, type CaptureState } from '../capture/state';

export type CalendarDay = Readonly<{
  range: CalendarRange;
  events: ReadonlyArray<CalendarEvent>;
  cancelled: ReadonlyArray<CalendarEvent>;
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
};

export const calendarInitialState: CalendarState & MeetingsState & CaptureState = {
  ...meetingsInitialState,
  ...captureInitialState,
  calendarSources: [],
  calendarRoles: [],
  calendarDay: null,
  calendarShownDay: null,
  calendarSourcesError: null,
  calendarEventsError: null,
};
