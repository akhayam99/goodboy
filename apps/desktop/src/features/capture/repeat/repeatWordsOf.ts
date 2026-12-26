import { formatDayMonth } from '../../../shared/utils/time/formatDayMonth';
import { formatWeekday } from '../../../shared/utils/time/formatWeekday';
import { repeatRuleOf } from './repeatRuleOf';

type Params = {
  readonly value: string;
};

type DateParams = {
  readonly date: number;
};

type NumberParams = {
  readonly value: number;
};

const LAST_DATE = 31;
const LEAP_YEAR = 2028;
const A_SUNDAY = 2;
const TEENS: ReadonlySet<number> = new Set([11, 12, 13]);
const ENDINGS: ReadonlyMap<number, string> = new Map([
  [1, 'st'],
  [2, 'nd'],
  [3, 'rd'],
]);

const ordinalOf = ({ value }: NumberParams): string =>
  `${value}${TEENS.has(value) ? 'th' : (ENDINGS.get(value % 10) ?? 'th')}`;

const monthDayOf = ({ date }: DateParams): string => {
  if (date === LAST_DATE) {
    return 'Last day of every month';
  }
  return date === 1
    ? 'Every first of the month'
    : `Every ${ordinalOf({ value: date })} of the month`;
};

export const repeatWordsOf = ({ value }: Params): string => {
  const rule = repeatRuleOf({ value });
  if (rule === null) {
    return 'Repeats';
  }
  switch (rule.kind) {
    case 'day':
      return 'Every day';
    case 'weekday':
      return 'Every weekday';
    case 'week':
      return `Every ${formatWeekday({ at: new Date(LEAP_YEAR, 0, A_SUNDAY + rule.weekday).getTime() })}`;
    case 'weeks':
      return `Every ${rule.every} weeks`;
    case 'month':
      return monthDayOf({ date: rule.date });
    case 'year':
      return `Every year on ${formatDayMonth({ at: new Date(LEAP_YEAR, rule.month - 1, rule.date).getTime() })}`;
    default: {
      const unreachable: never = rule;
      return unreachable;
    }
  }
};
