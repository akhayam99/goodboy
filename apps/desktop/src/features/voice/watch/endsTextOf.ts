import { formatSpan } from '../../../shared/utils/time/formatSpan';

type Params = {
  readonly expiresAt: string;
  readonly now: number;
};

export const endsTextOf = ({ expiresAt, now }: Params): string =>
  `Ends in ${formatSpan({ from: now, to: Date.parse(expiresAt) })}`;
