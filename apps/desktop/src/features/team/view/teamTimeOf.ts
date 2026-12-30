import { dayLabelOf } from '../../../shared/utils/time/dayLabelOf';
import { formatClock } from '../../../shared/utils/time/formatClock';

type Params = {
  readonly ts: string;
  readonly now: number;
};

export const teamTimeOf = ({ ts, now }: Params): string => {
  const at = Number(ts) * 1000;
  const day = dayLabelOf({ at, now });
  const clock = formatClock({ at });
  return day === 'Today' ? clock : `${day} ${clock}`;
};
