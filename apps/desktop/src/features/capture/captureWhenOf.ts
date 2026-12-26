import { formatClock } from '../../shared/utils/time/formatClock';
import { captureDayOf } from './captureDayOf';

type Params = {
  readonly at: number;
  readonly now: number;
  readonly isInSentence?: boolean;
};

const RELATIVE_DAYS: ReadonlySet<string> = new Set(['Today', 'Tomorrow', 'Yesterday']);

export const captureWhenOf = ({ at, now, isInSentence = false }: Params): string => {
  const day = captureDayOf({ at, now });
  const clock = formatClock({ at });
  if (!isInSentence) {
    return `${day} ${clock}`;
  }
  return RELATIVE_DAYS.has(day) ? `${day.toLowerCase()} at ${clock}` : `on ${day} at ${clock}`;
};
