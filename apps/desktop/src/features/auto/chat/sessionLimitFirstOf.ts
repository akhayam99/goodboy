import { formatUsd } from '@goodboy/ui';

type Params = {
  readonly sessionCapUsd: number | null;
  readonly usd: number | null;
};

export const sessionLimitFirstOf = ({ sessionCapUsd, usd }: Params): string | null => {
  const isOverSession = sessionCapUsd !== null && (usd === null || usd > sessionCapUsd);
  if (!isOverSession) {
    return null;
  }
  return `The session limit is ${formatUsd(sessionCapUsd)} and comes first. Raise it first.`;
};
