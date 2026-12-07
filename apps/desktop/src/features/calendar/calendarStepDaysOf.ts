import type { CalendarDaysShown, CalendarSpan } from '@goodboy/ui';

type Params = {
  readonly shown: CalendarDaysShown | null;
  readonly span: CalendarSpan;
};

export const calendarStepDaysOf = ({ shown, span }: Params): CalendarDaysShown => {
  if (shown !== null) {
    return shown;
  }
  return span === 'day' ? 1 : 7;
};
