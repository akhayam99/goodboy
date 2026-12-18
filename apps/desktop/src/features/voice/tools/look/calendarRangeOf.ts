import type { CalendarRange } from '@goodboy/types';

export type CalendarLookRange = 'today' | 'tomorrow' | 'week';

type Params = {
  readonly now: number;
  readonly range: CalendarLookRange;
};

type DayParams = {
  readonly now: number;
  readonly offset: number;
};

const DAYS: Readonly<Record<CalendarLookRange, { readonly from: number; readonly to: number }>> = {
  today: { from: 0, to: 1 },
  tomorrow: { from: 1, to: 2 },
  week: { from: 0, to: 7 },
};

const dayStartOf = ({ now, offset }: DayParams): number => {
  const date = new Date(now);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset).getTime();
};

export const calendarRangeOf = ({ now, range }: Params): CalendarRange => ({
  from: dayStartOf({ now, offset: DAYS[range].from }),
  to: dayStartOf({ now, offset: DAYS[range].to }),
});
