import { CAL_GUTTER_PX } from '../../calendarGeometry';
import type { WeekGridDay } from './types';

type Params = {
  readonly days: ReadonlyArray<WeekGridDay>;
  readonly width: number;
  readonly weekendShare: number;
};

export type Columns = {
  readonly shares: ReadonlyArray<number>;
  readonly widths: ReadonlyArray<number>;
};

export const columnsOf = ({ days, width, weekendShare }: Params): Columns => {
  const shares = days.map((day) => (day.isWeekend ? weekendShare : 1));
  const total = Math.max(
    shares.reduce((sum, share) => sum + share, 0),
    1,
  );
  const room = Math.max(width - CAL_GUTTER_PX, 0);
  return { shares, widths: shares.map((share) => (room * share) / total) };
};
