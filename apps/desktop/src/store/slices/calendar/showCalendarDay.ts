import type { SliceDeps } from '../../slice-types';
import type { ShowCalendarDayParams } from './types';

export const showCalendarDay = ({ set }: SliceDeps) => {
  return ({ day }: ShowCalendarDayParams): void => {
    set({ calendarShownDay: day });
  };
};
