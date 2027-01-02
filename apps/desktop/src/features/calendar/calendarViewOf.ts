import {
  CAL_DAY_MAX_PX,
  CAL_GUTTER_PX,
  calendarFitOf,
  type CalendarFit,
  type WeekGridDay,
} from '@goodboy/ui';
import type { CalendarEvent, CalendarRoleEntry, ReminderEntry } from '@goodboy/types';
import { formatDayMonth } from '../../shared/utils/time/formatDayMonth';
import { formatIntl } from '../../shared/utils/time/formatIntl';
import type { MeetingState } from '../meetings/meetingStateOf';
import { calendarLinesOf } from './calendarLinesOf';
import { calendarWeekOf } from './calendarWeekOf';
import { calendarWindowOf, type CalendarWindow } from './calendarWindowOf';
import type { CalendarView } from './calendarView';

export type ShortRange = {
  readonly month: string;
  readonly day: string;
  readonly end: string | null;
};

export type CalendarViewModel = {
  readonly fit: CalendarFit;
  readonly days: ReadonlyArray<WeekGridDay>;
  readonly window: CalendarWindow;
  readonly gridWidth: number;
  readonly rangeLabel: string;
  readonly shortRange: ShortRange;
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

const shortRangeOf = ({ days }: LabelParams): ShortRange => {
  const from = new Date(Number(days[0]?.key));
  const to = new Date(Number(days[days.length - 1]?.key));
  const month = formatIntl({ at: from.getTime(), options: { month: 'short' } });
  const day = `${from.getDate()}`;
  if (days.length < 2) {
    return { month, day, end: null };
  }
  if (from.getMonth() === to.getMonth()) {
    return { month, day, end: `${to.getDate()}` };
  }
  return { month, day, end: formatDayMonth({ at: to.getTime() }) };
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
    shortRange: shortRangeOf({ days }),
    isEmpty: week.isEmpty && days.every((day) => day.lines.length === 0),
    scrollKey: `${span}:${days[0]?.key ?? ''}`,
  };
};
