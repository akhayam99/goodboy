import type { CalendarDaysShown } from '@goodboy/ui';
import { dayStartOf } from './dayStartOf';

export type StepDirection = -1 | 1;

type Params = {
  readonly shown: number;
  readonly days: CalendarDaysShown;
  readonly direction: StepDirection;
};

export const calendarStepOf = ({ shown, days, direction }: Params): number =>
  dayStartOf({ at: shown, dayOffset: direction * days });
