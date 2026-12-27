import { formatDayMonth } from '../../shared/utils/time/formatDayMonth';
import { formatWeekday } from '../../shared/utils/time/formatWeekday';
import { dayStartOf } from '../calendar/dayStartOf';

type Params = {
  readonly at: number;
  readonly now: number;
};

const NAMED_DAYS_AHEAD = 6;

export const captureDayOf = ({ at, now }: Params): string => {
  const day = dayStartOf({ at });
  if (day === dayStartOf({ at: now })) {
    return 'Today';
  }
  if (day === dayStartOf({ at: now, dayOffset: 1 })) {
    return 'Tomorrow';
  }
  if (day === dayStartOf({ at: now, dayOffset: -1 })) {
    return 'Yesterday';
  }
  if (day > now && day <= dayStartOf({ at: now, dayOffset: NAMED_DAYS_AHEAD })) {
    return formatWeekday({ at });
  }
  const date = `${formatWeekday({ at, isShort: true })} ${formatDayMonth({ at })}`;
  const year = new Date(at).getFullYear();
  return year === new Date(now).getFullYear() ? date : `${date}, ${year}`;
};
