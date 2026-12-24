import { formatUsd } from '@goodboy/ui';

type Params = {
  readonly capUsd: number;
};

export const pausedAtLimitTextOf = ({ capUsd }: Params): string =>
  `Paused at the ${formatUsd(capUsd)} limit`;
