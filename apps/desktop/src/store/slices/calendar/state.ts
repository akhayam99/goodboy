import type {
  CalendarEvent,
  CalendarRange,
  CalendarRoleEntry,
  CalendarSource,
  CalendarSourceFailure,
} from '@goodboy/types';
import type { CalendarDaysShown } from '@goodboy/ui';
import { meetingsInitialState, type MeetingsState } from '../meetings/state';
import { captureInitialState, type CaptureState } from '../capture/state';
import { notesInitialState, type NotesState } from '../notes/state';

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
  readonly calendarDaysShown: CalendarDaysShown | null;
  readonly calendarSourcesError: string | null;
  readonly calendarEventsError: string | null;
};

export const calendarInitialState: CalendarState & MeetingsState & CaptureState & NotesState = {
  ...meetingsInitialState,
  ...captureInitialState,
  ...notesInitialState,
  calendarSources: [],
  calendarRoles: [],
  calendarDay: null,
  calendarShownDay: null,
  calendarDaysShown: null,
  calendarSourcesError: null,
  calendarEventsError: null,
};
