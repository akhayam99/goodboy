import type { ColumnPlace } from './columnPlace';

type Params = {
  readonly place: ColumnPlace;
};

export const railPlaceOf = ({ place }: Params): Exclude<ColumnPlace, null | 'calendarMeeting'> => {
  if (place === 'calendarMeeting') {
    return 'calendar';
  }
  return place === null ? 'board' : place;
};
