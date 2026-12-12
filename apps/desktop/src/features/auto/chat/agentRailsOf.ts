import type { AutoDelegation } from '@goodboy/db';
import type { TraceRailPosition } from './trace/traceTypes';

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

export const agentRailsOf = ({ delegations }: Params): ReadonlyArray<TraceRailPosition> =>
  delegations.map((delegation, index) => {
    const before = delegations[index - 1];
    const after = delegations[index + 1];
    const hasPrevious = before !== undefined && delegation.retryOf === before.id;
    const hasNext = after !== undefined && after.retryOf === delegation.id;
    if (hasPrevious) {
      return hasNext ? 'middle' : 'last';
    }
    return hasNext ? 'first' : 'only';
  });
