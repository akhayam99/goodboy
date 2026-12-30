import { dayLabelOf } from '../../../../../../shared/utils/time/dayLabelOf';
import { formatClock } from '../../../../../../shared/utils/time/formatClock';

type Params = {
  readonly at: number;
  readonly now: number;
};

export const namedWhenOf = ({ at, now }: Params): string => {
  const day = dayLabelOf({ at, now });
  const clock = formatClock({ at });
  return day === 'Today' ? clock : `${day} ${clock}`;
};
