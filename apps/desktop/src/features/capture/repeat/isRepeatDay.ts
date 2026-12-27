import type { RepeatPattern } from './repeatRule';

type Params = {
  readonly pattern: RepeatPattern;
  readonly anchor: Date;
  readonly day: Date;
};

type DateParams = {
  readonly date: Date;
};

const DAY_MS = 86_400_000;
const DAYS_IN_WEEK = 7;
const SUNDAY = 0;
const SATURDAY = 6;

const dayNumberOf = ({ date }: DateParams): number =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;

const lastDateOf = ({ date }: DateParams): number =>
  new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

export const isRepeatDay = ({ pattern, anchor, day }: Params): boolean => {
  switch (pattern.kind) {
    case 'day':
      return true;
    case 'weekday':
      return day.getDay() !== SUNDAY && day.getDay() !== SATURDAY;
    case 'week':
      return day.getDay() === pattern.weekday;
    case 'weeks': {
      const apart = dayNumberOf({ date: day }) - dayNumberOf({ date: anchor });
      return apart % (pattern.every * DAYS_IN_WEEK) === 0;
    }
    case 'month':
      return day.getDate() === Math.min(pattern.date, lastDateOf({ date: day }));
    case 'year':
      return (
        day.getMonth() + 1 === pattern.month &&
        day.getDate() === Math.min(pattern.date, lastDateOf({ date: day }))
      );
    default: {
      const unreachable: never = pattern;
      return unreachable;
    }
  }
};
