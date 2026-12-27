import { formatDayMonth } from '../../../shared/utils/time/formatDayMonth';
import { formatWeekday } from '../../../shared/utils/time/formatWeekday';
import { dayStartOf } from '../../calendar/dayStartOf';

type Params = {
  readonly now: number;
  readonly lastDayMs: number | null;
};

export type Since = Readonly<{
  atMs: number;
  words: string;
}>;

const NOON_HOUR = 12;
const WEEKDAY_DAYS = 6;

export const sinceOf = ({ now, lastDayMs }: Params): Since => {
  const yesterday = dayStartOf({ at: now, dayOffset: -1 });
  if (lastDayMs !== null && lastDayMs < yesterday) {
    const atMs = dayStartOf({ at: lastDayMs });
    const isThisWeek = atMs >= dayStartOf({ at: now, dayOffset: -WEEKDAY_DAYS });
    return {
      atMs,
      words: `since ${isThisWeek ? formatWeekday({ at: atMs }) : formatDayMonth({ at: atMs })}`,
    };
  }
  return new Date(now).getHours() < NOON_HOUR
    ? { atMs: yesterday, words: 'since yesterday' }
    : { atMs: dayStartOf({ at: now }), words: 'today' };
};
