import type { AppStore } from '../../../store/store';
import { dayStartOf } from '../../calendar/dayStartOf';

type Params = {
  readonly state: Pick<AppStore, 'calendarDay'>;
  readonly now: number;
};

export const isTodayKnownOf = ({ state, now }: Params): boolean => {
  const shown = state.calendarDay;
  const from = dayStartOf({ at: now });
  const to = dayStartOf({ at: now, dayOffset: 1 });
  return shown !== null && shown.range.from <= from && shown.range.to >= to;
};
