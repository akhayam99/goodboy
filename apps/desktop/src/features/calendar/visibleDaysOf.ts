import type { CalendarDaysShown, WeekGridDay } from '@goodboy/ui';
import { windowStartOf } from './windowStartOf';

type Params = {
  readonly week: ReadonlyArray<WeekGridDay>;
  readonly count: CalendarDaysShown;
  readonly shown: number;
};

const WORK_DAYS = 5;

export const visibleDaysOf = ({ week, count, shown }: Params): ReadonlyArray<WeekGridDay> => {
  if (count === 7) {
    return week;
  }
  if (count === 5) {
    return week.slice(0, WORK_DAYS);
  }
  const index = Math.max(
    week.findIndex((day) => day.key === String(shown)),
    0,
  );
  if (count === 1) {
    return week.slice(index, index + 1);
  }
  const start = windowStartOf({ index, count, length: week.length });
  return week.slice(start, start + count);
};
