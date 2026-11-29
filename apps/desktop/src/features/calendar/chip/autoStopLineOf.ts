import { formatClock } from '../../../shared/utils/time/formatClock';

type Params = {
  readonly autoStopAt: number | null;
  readonly now: number;
};

const WARNING_MS = 60_000;

export const autoStopLineOf = ({ autoStopAt, now }: Params): string | null => {
  if (autoStopAt === null || autoStopAt - now > WARNING_MS) {
    return null;
  }
  return `Stopping at ${formatClock({ at: autoStopAt })}. The call is over.`;
};
