import type { CalendarSource } from '@goodboy/types';

type Params = {
  readonly source: Pick<CalendarSource, 'kind' | 'label'>;
  readonly isLong?: boolean;
};

export const sourceNameOf = ({ source, isLong = false }: Params): string => {
  if (source.kind !== 'eventkit') {
    return source.label;
  }
  return isLong ? 'Calendars on this Mac' : 'This Mac';
};
