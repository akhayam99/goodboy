import { CAL_GUTTER_PX } from '../../calendarGeometry';
import type { WeekGridDay } from './types';

type Params = {
  readonly days: ReadonlyArray<WeekGridDay>;
  readonly width: number;
};

export type Columns = {
  readonly shares: ReadonlyArray<number>;
  readonly widths: ReadonlyArray<number>;
};

export const columnsOf = ({ days, width }: Params): Columns => {
  const shares = days.map(() => 1);
  const total = Math.max(
    shares.reduce((sum, share) => sum + share, 0),
    1,
  );
  const room = Math.max(width - CAL_GUTTER_PX, 0);
  return { shares, widths: shares.map((share) => (room * share) / total) };
};
