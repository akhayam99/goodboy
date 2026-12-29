import { formatClock } from '../../shared/utils/time/formatClock';
import { formatDayMonth } from '../../shared/utils/time/formatDayMonth';
import { formatWeekday } from '../../shared/utils/time/formatWeekday';

const WEEKDAY_SPAN_DAYS = 6;

type DayParams = {
  readonly atMs: number;
};

const calendarDayOf = ({ atMs }: DayParams): number => {
  const date = new Date(atMs);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
};

type Params = {
  readonly resetAtMs: number;
  readonly nowMs: number;
};

export const limitResetWordsOf = ({ resetAtMs, nowMs }: Params): string => {
  const clock = `at ${formatClock({ at: resetAtMs })}`;
  const daysApart = Math.abs(calendarDayOf({ atMs: resetAtMs }) - calendarDayOf({ atMs: nowMs }));
  if (daysApart === 0) {
    return clock;
  }
  if (daysApart <= WEEKDAY_SPAN_DAYS) {
    return `${formatWeekday({ at: resetAtMs, isShort: true })} ${clock}`;
  }
  return `${formatDayMonth({ at: resetAtMs })} ${clock}`;
};
