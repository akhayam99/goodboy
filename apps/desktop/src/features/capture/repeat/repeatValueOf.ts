import type { RepeatPattern, RepeatRule } from './repeatRule';

type Params = {
  readonly rule: RepeatRule;
};

type PatternParams = {
  readonly pattern: RepeatPattern;
};

const patternTextOf = ({ pattern }: PatternParams): string => {
  switch (pattern.kind) {
    case 'day':
    case 'weekday':
      return pattern.kind;
    case 'week':
      return `week:${pattern.weekday}`;
    case 'weeks':
      return `weeks:${pattern.every}`;
    case 'month':
      return `month:${pattern.date}`;
    case 'year':
      return `year:${pattern.month}-${pattern.date}`;
    default: {
      const unreachable: never = pattern;
      return unreachable;
    }
  }
};

export const repeatValueOf = ({ rule }: Params): string =>
  `${patternTextOf({ pattern: rule })}@${rule.minutes}`;
