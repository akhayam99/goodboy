import { calendarRangeOf } from './calendarRangeOf';
import { dayStartOf } from './dayStartOf';

export type MonthCell = {
  readonly day: number;
  readonly date: number;
  readonly isOutside: boolean;
  readonly isToday: boolean;
  readonly isPast: boolean;
  readonly isInShownRange: boolean;
};

type Params = {
  readonly month: number;
  readonly shown: number;
  readonly days: number;
  readonly today: number;
};

const WEEKS = 6;
const WEEK_DAYS = 7;

export const monthCellsOf = ({ month, shown, days, today }: Params): ReadonlyArray<MonthCell> => {
  const sinceMonday = (new Date(month).getDay() + WEEK_DAYS - 1) % WEEK_DAYS;
  const first = dayStartOf({ at: month, dayOffset: -sinceMonday });
  const range = calendarRangeOf({ from: shown, days });
  const monthIndex = new Date(month).getMonth();
  return Array.from({ length: WEEKS * WEEK_DAYS }, (_, offset): MonthCell => {
    const day = dayStartOf({ at: first, dayOffset: offset });
    return {
      day,
      date: new Date(day).getDate(),
      isOutside: new Date(day).getMonth() !== monthIndex,
      isToday: day === today,
      isPast: day < today,
      isInShownRange: day >= range.from && day < range.to,
    };
  });
};
