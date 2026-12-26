import type { RepeatPattern } from './repeat/repeatRule';

type Params = {
  readonly pattern: RepeatPattern;
  readonly day: Date;
};

export const noteRepeatOf = ({ pattern, day }: Params): RepeatPattern => {
  switch (pattern.kind) {
    case 'day':
    case 'weekday':
    case 'weeks':
      return pattern;
    case 'week':
      return { kind: 'week', weekday: day.getDay() };
    case 'month':
      return { kind: 'month', date: day.getDate() };
    case 'year':
      return { kind: 'year', month: day.getMonth() + 1, date: day.getDate() };
    default: {
      const unreachable: never = pattern;
      return unreachable;
    }
  }
};
