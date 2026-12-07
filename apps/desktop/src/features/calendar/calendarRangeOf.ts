import type { CalendarRange } from '@goodboy/types';
import { dayStartOf } from './dayStartOf';

type Params = {
  readonly from: number;
  readonly days: number;
};

export const calendarRangeOf = ({ from, days }: Params): CalendarRange => ({
  from: dayStartOf({ at: from }),
  to: dayStartOf({ at: from, dayOffset: days }),
});
