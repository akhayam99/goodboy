import { formatClock } from '../../shared/utils/time/formatClock';
import { formatDayMonth } from '../../shared/utils/time/formatDayMonth';
import { formatWeekday } from '../../shared/utils/time/formatWeekday';
import { dayStartOf } from '../calendar/dayStartOf';

type Params = {
  readonly at: number;
  readonly now: number;
};

export const captureWhenOf = ({ at, now }: Params): string => {
  const day = dayStartOf({ at });
  const clock = formatClock({ at });
  if (day === dayStartOf({ at: now })) {
    return `Today ${clock}`;
  }
  if (day === dayStartOf({ at: now, dayOffset: 1 })) {
    return `Tomorrow ${clock}`;
  }
  return `${formatWeekday({ at, isShort: true })} ${formatDayMonth({ at })} ${clock}`;
};
