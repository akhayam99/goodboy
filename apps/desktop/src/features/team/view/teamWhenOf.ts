import { dayLabelOf } from '../../../shared/utils/time/dayLabelOf';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { teamTimeOf } from './teamTimeOf';

type Params = {
  readonly ts: string;
  readonly now: number;
  readonly heading?: string | null;
};

export const teamWhenOf = ({ ts, now, heading = null }: Params): string => {
  const at = Number(ts) * 1000;
  const day = dayLabelOf({ at, now });
  if (heading === null) {
    return day === 'Today' ? teamTimeOf({ ts, now }) : day;
  }
  const clock = formatClock({ at });
  return day === heading ? clock : `${day} ${clock}`;
};
