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

export type LatestOfChain =
  | Readonly<{ kind: 'latest'; delegation: AutoDelegation }>
  | Readonly<{ kind: 'fork'; at: AutoDelegation; branches: ReadonlyArray<AutoDelegation> }>;

export const latestOfChainOf = ({
  delegation,
  delegations,
}: LatestOfChainParams): LatestOfChain => {
  const seen = new Set<string>([delegation.id]);
  let current = delegation;
  for (;;) {
    const from = current;
    const candidates = delegations.filter(
      (later) =>
        !seen.has(later.id) &&
        !isDeclined({ later }) &&
        (later.retryOf === from.id || delegationReplacesOf({ delegation: later }) === from.id),
    );
    const replacements = candidates.filter(
      (later) => delegationReplacesOf({ delegation: later }) === from.id,
    );
    if (replacements.length > 1) {
      return {
        kind: 'fork',
        at: from,
        branches: replacements.sort((first, second) => first.createdAt - second.createdAt),
      };
    }
    const next = candidates.sort((first, second) => second.createdAt - first.createdAt)[0];
    if (next === undefined) {
      return { kind: 'latest', delegation: current };
    }
    seen.add(next.id);
    current = next;
  }
};
