import {
  autoRefusalUserReason,
  isAutoRefusedBlock,
  refusalStreakOf,
  type StreakRow,
} from '@goodboy/core/auto';
import type { AutoTree } from '@goodboy/db';
import type { AutoBreaker } from './state';

type Params = {
  readonly tree: Pick<AutoTree, 'phase' | 'blockedReason' | 'generation'>;
  readonly rows: ReadonlyArray<StreakRow>;
};

export const breakerOf = ({ tree, rows }: Params): AutoBreaker | null => {
  if (tree.phase !== 'blocked' || !isAutoRefusedBlock({ reason: tree.blockedReason })) {
    return null;
  }
  const { refusals } = refusalStreakOf({ rows, generation: tree.generation });
  const reasons = [
    ...new Set(refusals.map((payload) => autoRefusalUserReason({ code: payload.code }))),
  ];
  return reasons.length === 0 ? null : { reasons };
};
