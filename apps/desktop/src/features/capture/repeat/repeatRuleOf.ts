import type { RepeatPattern, RepeatRule } from './repeatRule';

type Params = {
  readonly value: string | null;
};

type PatternParams = {
  readonly text: string;
};

type RangeParams = {
  readonly text: string | undefined;
  readonly from: number;
  readonly to: number;
};

const DAY_MINUTES = 24 * 60;
const MOST_WEEKS = 52;
const WHOLE = /^\d{1,4}$/;

const wholeWithin = ({ text, from, to }: RangeParams): number | null => {
  if (text === undefined || !WHOLE.test(text)) {
    return null;
  }
  const value = Number(text);
  return value >= from && value <= to ? value : null;
};

const patternOf = ({ text }: PatternParams): RepeatPattern | null => {
  const [kind = '', detail] = text.split(':');
  switch (kind) {
    case 'day':
    case 'weekday':
      return detail === undefined ? { kind } : null;
    case 'week': {
      const weekday = wholeWithin({ text: detail, from: 0, to: 6 });
      return weekday === null ? null : { kind, weekday };
    }
    case 'weeks': {
      const every = wholeWithin({ text: detail, from: 2, to: MOST_WEEKS });
      return every === null ? null : { kind, every };
    }
    case 'month': {
      const date = wholeWithin({ text: detail, from: 1, to: 31 });
      return date === null ? null : { kind, date };
    }
    case 'year': {
      const [first, second] = (detail ?? '').split('-');
      const month = wholeWithin({ text: first, from: 1, to: 12 });
      const date = wholeWithin({ text: second, from: 1, to: 31 });
      return month === null || date === null ? null : { kind, month, date };
    }
    default:
      return null;
  }
};

export const repeatRuleOf = ({ value }: Params): RepeatRule | null => {
  if (value === null) {
    return null;
  }
  const [head = '', clock, extra] = value.split('@');
  const minutes = wholeWithin({ text: clock, from: 0, to: DAY_MINUTES - 1 });
  const pattern = patternOf({ text: head });
  return pattern === null || minutes === null || extra !== undefined
    ? null
    : { ...pattern, minutes };
};
