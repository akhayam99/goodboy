import {
  CAL_DAY_MAX_PX,
  CAL_GUTTER_PX,
  calendarFitOf,
  type CalendarFit,
  type WeekGridDay,
} from '@goodboy/ui';
import type { CalendarEvent, CalendarRoleEntry, ReminderEntry } from '@goodboy/types';
import type { MeetingState } from '../meetings/meetingStateOf';
import { calendarLinesOf } from './calendarLinesOf';
import { calendarWeekOf } from './calendarWeekOf';
import { calendarWindowOf, type CalendarWindow } from './calendarWindowOf';
import type { CalendarView } from './calendarView';

export type CalendarViewModel = {
  readonly fit: CalendarFit;
  readonly days: ReadonlyArray<WeekGridDay>;
  readonly window: CalendarWindow;
  readonly gridWidth: number;
  readonly rangeLabel: string;
  readonly isEmpty: boolean;
  readonly scrollKey: string;
};

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
  readonly adhoc?: ReadonlyArray<MeetingState>;
  readonly notes?: ReadonlyArray<ReminderEntry>;
  readonly now: number;
  readonly shown: number;
  readonly span: CalendarView;
  readonly contentWidth: number;
};

type LabelParams = {
  readonly days: ReadonlyArray<WeekGridDay>;
};

const rangeLabelOf = ({ days }: LabelParams): string => {
  const first = days[0];
  const last = days[days.length - 1];
  if (first === undefined || last === undefined || first === last) {
    return first?.label ?? '';
  }
  return `${first.label} to ${last.label}`;
};

export const calendarViewOf = ({
  events,
  roles,
  adhoc,
  notes = [],
  now,
  shown,
  span,
  contentWidth,
}: Params): CalendarViewModel => {
  const fit = calendarFitOf({ contentWidth, span });
  const week = calendarWeekOf({ events, roles, adhoc, now, shown, days: fit.days });
  const days = week.days.map((day) => ({
    ...day,
    lines: calendarLinesOf({ entries: notes, dayStart: Number(day.key), now }),
  }));
  const room = contentWidth;
  return {
    fit,
    days,
    window: calendarWindowOf({ days, now }),
    gridWidth: span === 'day' ? Math.min(room, CAL_GUTTER_PX + CAL_DAY_MAX_PX) : room,
    rangeLabel: rangeLabelOf({ days }),
    isEmpty: week.isEmpty && days.every((day) => day.lines.length === 0),
    scrollKey: `${span}:${days[0]?.key ?? ''}`,
  };
};
