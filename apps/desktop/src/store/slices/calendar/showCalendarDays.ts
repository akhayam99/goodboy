import type { SliceDeps } from '../../slice-types';
import type { ShowCalendarDaysParams } from './types';

export const showCalendarDays = ({ set }: SliceDeps) => {
  return ({ days }: ShowCalendarDaysParams): void => {
    set({ calendarDaysShown: days });
  };
};
