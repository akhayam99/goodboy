import type { AutoDelegation } from '@goodboy/db';
import { delegationReplacesOf } from '../../../../features/auto/delegationReplacesOf';

export type LatestOfChainParams = Readonly<{
  delegation: AutoDelegation;
  delegations: ReadonlyArray<AutoDelegation>;
}>;

type DeclinedParams = {
  readonly later: AutoDelegation;
};

const isDeclined = ({ later }: DeclinedParams): boolean =>
  later.state === 'settled' && later.outcome === 'stopped' && later.reason === 'declined';

export const latestOfChainOf = ({
  delegation,
  delegations,
}: LatestOfChainParams): AutoDelegation => {
  const seen = new Set<string>([delegation.id]);
  let current = delegation;
  for (;;) {
    const from = current;
    const next = delegations
      .filter(
        (later) =>
          !seen.has(later.id) &&
          !isDeclined({ later }) &&
          (later.retryOf === from.id || delegationReplacesOf({ delegation: later }) === from.id),
      )
      .sort((first, second) => second.createdAt - first.createdAt)[0];
    if (next === undefined) {
      return current;
    }
    seen.add(next.id);
    current = next;
  }
};
