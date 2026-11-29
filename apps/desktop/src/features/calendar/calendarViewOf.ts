import {
  CAL_DAY_MAX_PX,
  CAL_GUTTER_PX,
  CAL_RAIL_GAP_PX,
  CAL_RAIL_PX,
  calendarFitOf,
  type CalendarFit,
  type WeekGridDay,
} from '@goodboy/ui';
import type { CalendarEvent, CalendarRoleEntry } from '@goodboy/types';
import { calendarWeekOf } from './calendarWeekOf';
import { calendarWindowOf, type CalendarWindow } from './calendarWindowOf';
import type { CalendarView } from './calendarView';
import { visibleDaysOf } from './visibleDaysOf';

export type CalendarViewModel = {
  readonly fit: CalendarFit;
  readonly days: ReadonlyArray<WeekGridDay>;
  readonly window: CalendarWindow;
  readonly gridWidth: number;
  readonly rangeLabel: string;
  readonly weekendNote: string | null;
  readonly isEmpty: boolean;
  readonly scrollKey: string;
};

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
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
  now,
  shown,
  span,
  contentWidth,
}: Params): CalendarViewModel => {
  const week = calendarWeekOf({ events, roles, now, shown });
  const fit = calendarFitOf({
    contentWidth,
    hasWeekendEvents: week.weekendEventCount > 0,
    span,
  });
  const days = visibleDaysOf({ week: week.days, count: fit.days, shown });
  const railWidth = fit.hasRail ? CAL_RAIL_PX + CAL_RAIL_GAP_PX : 0;
  const room = contentWidth - railWidth;
  return {
    fit,
    days,
    window: calendarWindowOf({ days, now }),
    gridWidth: span === 'day' ? Math.min(room, CAL_GUTTER_PX + CAL_DAY_MAX_PX) : room,
    rangeLabel: rangeLabelOf({ days }),
    weekendNote: fit.isWeekendFolded ? `+${week.weekendEventCount} on Sat, Sun` : null,
    isEmpty: week.isEmpty,
    scrollKey: `${span}:${days.map((day) => day.key).join(',')}`,
  };
};
