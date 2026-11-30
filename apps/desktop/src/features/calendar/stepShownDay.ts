import type { CalendarDaysShown } from '@goodboy/ui';
import { useAppStore } from '../../store';
import { calendarStepOf, type StepDirection } from './calendarStepOf';
import type { CalendarView } from './calendarView';
import { dayStartOf } from './dayStartOf';

type Params = {
  readonly span: CalendarView;
  readonly days: CalendarDaysShown;
  readonly direction: StepDirection;
  readonly now: number;
};

export const stepShownDay = ({ span, days, direction, now }: Params): void => {
  const state = useAppStore.getState();
  const shown = state.calendarShownDay ?? dayStartOf({ at: now });
  state.showCalendarDay({ day: calendarStepOf({ shown, span, days, direction }) });
};
