import { dayLabelOf } from '../../../../shared/utils/time/dayLabelOf';
import type { SpineItem, SpineTopItem } from '../sessionSpineTypes';

type Params = {
  readonly items: ReadonlyArray<SpineTopItem>;
  readonly now: number;
};

type DayKeyOfParams = {
  readonly atMs: number;
};

const dayKeyOf = ({ atMs }: DayKeyOfParams): string => new Date(atMs).toDateString();

export const spineDayRulesOf = ({ items, now }: Params): ReadonlyArray<SpineItem> => {
  const todayKey = dayKeyOf({ atMs: now });
  const out: Array<SpineItem> = [];
  let lastKey: string | null = null;
  for (const item of items) {
    const key = dayKeyOf({ atMs: item.atMs });
    if (key !== lastKey) {
      const label = dayLabelOf({ at: item.atMs, now });
      const isFirstToday = out.length === 0 && key === todayKey;
      out.push({ kind: 'day', id: `day:${key}`, label: isFirstToday ? `${label}, now` : label });
      lastKey = key;
    }
    out.push(item);
  }
  return out;
};
