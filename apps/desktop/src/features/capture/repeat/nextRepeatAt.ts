import { clockOnDay } from './clockOnDay';
import { dayAheadOf } from './dayAheadOf';
import { isRepeatDay } from './isRepeatDay';
import type { RepeatRule } from './repeatRule';

type Params = {
  readonly rule: RepeatRule;
  readonly dueAt: number;
  readonly after: number;
};

const MOST_DAYS_AHEAD = 366;

export const nextRepeatAt = ({ rule, dueAt, after }: Params): number | null => {
  const anchor = new Date(dueAt);
  for (let days = 0; days <= MOST_DAYS_AHEAD; days += 1) {
    const day = dayAheadOf({ at: after, days });
    const at = clockOnDay({ day, minutes: rule.minutes });
    if (at > after && isRepeatDay({ pattern: rule, anchor, day })) {
      return at;
    }
  }
  return null;
};
