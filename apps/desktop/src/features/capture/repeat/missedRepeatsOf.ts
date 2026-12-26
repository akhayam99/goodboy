import { clockOnDay } from './clockOnDay';
import { dayAheadOf } from './dayAheadOf';
import { isRepeatDay } from './isRepeatDay';
import type { RepeatRule } from './repeatRule';

type Params = {
  readonly rule: RepeatRule;
  readonly dueAt: number;
  readonly now: number;
};

export type MissedRepeats = Readonly<{
  newestAt: number;
  count: number;
}>;

const MOST_COUNTED = 100;

export const missedRepeatsOf = ({ rule, dueAt, now }: Params): MissedRepeats => {
  const anchor = new Date(dueAt);
  const firstDay = dayAheadOf({ at: dueAt, days: 0 }).getTime();
  let newestAt: number | null = null;
  let count = 1;
  for (let days = 0; count < MOST_COUNTED; days -= 1) {
    const day = dayAheadOf({ at: now, days });
    if (day.getTime() <= firstDay) {
      break;
    }
    const at = clockOnDay({ day, minutes: rule.minutes });
    if (at <= now && isRepeatDay({ pattern: rule, anchor, day })) {
      newestAt ??= at;
      count += 1;
    }
  }
  return { newestAt: newestAt ?? dueAt, count };
};
