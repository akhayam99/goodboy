import { formatDuration } from '../../../shared/utils/time/formatDuration';

const MINUTE = 60_000;
const SECOND = 1_000;

type Params = {
  readonly start: number;
  readonly now: number;
};

export const untilDurationOf = ({ start, now }: Params): string | null => {
  const left = start - now;
  if (left < SECOND) {
    return null;
  }
  const step = left < MINUTE ? SECOND : MINUTE;
  const rounded = Math.ceil(left / step) * step;
  return formatDuration({ durationMs: rounded });
};
