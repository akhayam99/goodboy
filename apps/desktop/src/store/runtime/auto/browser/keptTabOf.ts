import type { AutoDelegation } from '@goodboy/db';
import type { LentTab } from '../ports';

type Params = {
  readonly lent: LentTab | null;
  readonly earlier: Pick<AutoDelegation, 'settledAt' | 'createdAt'>;
  readonly isCovered: boolean;
  readonly isUserAsked: boolean;
  readonly nowMs: number;
};

const FRESH_MS = 10 * 60_000;

export const keptTabOf = ({
  lent,
  earlier,
  isCovered,
  isUserAsked,
  nowMs,
}: Params): string | null => {
  if (lent === null || lent.isCovered !== isCovered) {
    return null;
  }
  const endedAt = earlier.settledAt ?? earlier.createdAt;
  const lastUsedAt = Math.max(lent.lastActAt ?? endedAt, endedAt);
  return isUserAsked || nowMs - lastUsedAt <= FRESH_MS ? lent.tabId : null;
};
