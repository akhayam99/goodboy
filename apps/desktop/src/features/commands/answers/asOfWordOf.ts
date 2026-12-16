import { formatAge } from '../../../shared/utils/time/formatAge';

type Params = {
  readonly at: number;
  readonly now: number;
};

export const STALE_ANSWER_MS = 2 * 60_000;

export const asOfWordOf = ({ at, now }: Params): string | null =>
  now - at < STALE_ANSWER_MS ? null : `As of ${formatAge({ from: at, now })}`;
