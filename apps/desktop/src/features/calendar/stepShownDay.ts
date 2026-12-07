import type { CalendarDaysShown } from '@goodboy/ui';
import { useAppStore } from '../../store';
import { calendarStepOf, type StepDirection } from './calendarStepOf';
import { dayStartOf } from './dayStartOf';

type Params = {
  readonly days: CalendarDaysShown;
  readonly direction: StepDirection;
  readonly now: number;
};

export const stepShownDay = ({ days, direction, now }: Params): void => {
  const state = useAppStore.getState();
  const shown = state.calendarShownDay ?? dayStartOf({ at: now });
  state.showCalendarDay({ day: calendarStepOf({ shown, days, direction }) });
};
