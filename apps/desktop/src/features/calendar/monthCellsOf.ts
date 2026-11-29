import { dayStartOf } from './dayStartOf';
import { weekRangeOf } from './weekRangeOf';

export type MonthCell = {
  readonly day: number;
  readonly date: number;
  readonly isOutside: boolean;
  readonly isToday: boolean;
  readonly isInShownWeek: boolean;
};

type Params = {
  readonly month: number;
  readonly shown: number;
  readonly today: number;
};

const WEEKS = 6;
const WEEK_DAYS = 7;

export const monthCellsOf = ({ month, shown, today }: Params): ReadonlyArray<MonthCell> => {
  const first = weekRangeOf({ now: month }).from;
  const shownWeek = weekRangeOf({ now: shown });
  const monthIndex = new Date(month).getMonth();
  return Array.from({ length: WEEKS * WEEK_DAYS }, (_, offset): MonthCell => {
    const day = dayStartOf({ at: first, dayOffset: offset });
    return {
      day,
      date: new Date(day).getDate(),
      isOutside: new Date(day).getMonth() !== monthIndex,
      isToday: day === today,
      isInShownWeek: day >= shownWeek.from && day < shownWeek.to,
    };
  });
};
