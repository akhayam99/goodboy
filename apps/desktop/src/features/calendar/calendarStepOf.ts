import type { CalendarDaysShown, CalendarSpan } from '@goodboy/ui';
import { dayStartOf } from './dayStartOf';
import { weekRangeOf } from './weekRangeOf';
import { windowStartOf } from './windowStartOf';

export type StepDirection = -1 | 1;

type Params = {
  readonly shown: number;
  readonly span: CalendarSpan;
  readonly days: CalendarDaysShown;
  readonly direction: StepDirection;
};

type ThreeDaysParams = {
  readonly shown: number;
  readonly direction: StepDirection;
};

const WEEK_DAYS = 7;
const THREE_DAYS = 3;
const SUNDAY = 6;
const MONDAY = 0;

const threeDaysStepOf = ({ shown, direction }: ThreeDaysParams): number => {
  const weekStart = weekRangeOf({ now: shown }).from;
  const index = (new Date(shown).getDay() + SUNDAY) % WEEK_DAYS;
  const start = windowStartOf({ index, count: THREE_DAYS, length: WEEK_DAYS });
  const edge = direction === 1 ? start + THREE_DAYS : start - 1;
  const isLastOfWeek = direction === 1 && edge % WEEK_DAYS === SUNDAY;
  const isFirstOfWeek = direction === -1 && edge === MONDAY;
  const offset = isLastOfWeek || isFirstOfWeek ? edge : edge + direction;
  return dayStartOf({ at: weekStart, dayOffset: offset });
};

export const calendarStepOf = ({ shown, span, days, direction }: Params): number => {
  if (span === 'day' || days === 1) {
    return dayStartOf({ at: shown, dayOffset: direction });
  }
  if (days === THREE_DAYS) {
    return threeDaysStepOf({ shown, direction });
  }
  return dayStartOf({ at: shown, dayOffset: direction * WEEK_DAYS });
};
