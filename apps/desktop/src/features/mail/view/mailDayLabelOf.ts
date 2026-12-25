import { formatIntl } from '../../../shared/utils/time/formatIntl';

type Params = {
  readonly day: number;
  readonly now: number;
  readonly weekday: 'long' | 'short';
};

const DAY_MS = 24 * 60 * 60 * 1000;

export const mailDayLabelOf = ({ day, now, weekday }: Params): string => {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const ahead = Math.round((day - today.getTime()) / DAY_MS);
  if (ahead === 0) {
    return 'today';
  }
  if (ahead === 1) {
    return 'tomorrow';
  }
  if (ahead > 1 && ahead < 7) {
    return formatIntl({ at: day, options: { weekday } });
  }
  return formatIntl({ at: day, options: { day: 'numeric', month: 'short' } });
};
