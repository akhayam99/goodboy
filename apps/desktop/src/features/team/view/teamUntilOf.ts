import { formatClock } from '../../../shared/utils/time/formatClock';
import { formatDayMonth } from '../../../shared/utils/time/formatDayMonth';
import { dayStartOf } from '../../calendar/dayStartOf';

type Params = {
  readonly until: number;
  readonly now: number;
};

const DAY_MS = 86_400_000;

export const teamUntilOf = ({ until, now }: Params): string => {
  const clock = formatClock({ at: until });
  const days = Math.round((dayStartOf({ at: until }) - dayStartOf({ at: now })) / DAY_MS);
  if (days <= 0) {
    return `Today ${clock}`;
  }
  return days === 1 ? `Tomorrow ${clock}` : `${formatDayMonth({ at: until })} ${clock}`;
};
