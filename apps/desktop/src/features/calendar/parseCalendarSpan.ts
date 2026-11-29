import type { CalendarSpan } from '@goodboy/ui';

type Params = {
  readonly raw: string | undefined;
};

export const parseCalendarSpan = ({ raw }: Params): CalendarSpan =>
  raw === 'day' ? 'day' : 'week';
