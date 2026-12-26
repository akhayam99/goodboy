import { HOUR_MS } from './captureParseConstants';
import type { DayMatch } from './captureParseTypes';

type Params = {
  readonly now: number;
  readonly date: Extract<DayMatch, { readonly kind: 'date' }>;
};

const DAY_MS = 24 * HOUR_MS;
const YEARS_TO_LEAP = 8;

export const daysUntilDateOf = ({ now, date }: Params): number => {
  const current = new Date(now);
  const today = new Date(current.getFullYear(), current.getMonth(), current.getDate());
  const firstYear = date.year ?? current.getFullYear();
  for (let year = firstYear; year <= firstYear + YEARS_TO_LEAP; year += 1) {
    const day = new Date(year, date.month, date.dayOfMonth);
    const isReal = day.getMonth() === date.month;
    if (isReal && (date.year !== null || day.getTime() >= today.getTime())) {
      return Math.round((day.getTime() - today.getTime()) / DAY_MS);
    }
  }
  return 0;
};
