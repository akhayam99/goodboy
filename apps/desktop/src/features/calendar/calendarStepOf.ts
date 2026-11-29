import type { CalendarDaysShown, CalendarSpan } from '@goodboy/ui';
import { dayStartOf } from './dayStartOf';

export type StepDirection = -1 | 1;

type Params = {
  readonly shown: number;
  readonly span: CalendarSpan;
  readonly days: CalendarDaysShown;
  readonly direction: StepDirection;
};

const WEEK_DAYS = 7;
const THREE_DAYS = 3;

export const calendarStepOf = ({ shown, span, days, direction }: Params): number => {
  if (span === 'day' || days === 1) {
    return dayStartOf({ at: shown, dayOffset: direction });
  }
  const step = days === THREE_DAYS ? THREE_DAYS : WEEK_DAYS;
  return dayStartOf({ at: shown, dayOffset: direction * step });
};
