import { dayStartOf } from '../calendar/dayStartOf';

type Params = {
  readonly now: number;
};

export type NoteDayOption = Readonly<{
  label: string;
  day: number;
}>;

const LAST_HOUR_OF_TODAY = 23;
const DAYS_IN_WEEK = 7;
const MONDAY = 1;

export const noteDayOptionsOf = ({ now }: Params): ReadonlyArray<NoteDayOption> => {
  const today = new Date(now);
  const untilMonday = ((MONDAY - today.getDay() + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK) + 1;
  return [
    ...(today.getHours() < LAST_HOUR_OF_TODAY
      ? [{ label: 'Today', day: dayStartOf({ at: now }) }]
      : []),
    { label: 'Tomorrow', day: dayStartOf({ at: now, dayOffset: 1 }) },
    ...(untilMonday === 1 || untilMonday === DAYS_IN_WEEK
      ? []
      : [{ label: 'Monday', day: dayStartOf({ at: now, dayOffset: untilMonday }) }]),
    { label: 'In a week', day: dayStartOf({ at: now, dayOffset: DAYS_IN_WEEK }) },
  ];
};
