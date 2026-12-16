import type { AutoDelegation } from '@goodboy/db';

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

type RootParams = {
  readonly delegation: AutoDelegation;
  readonly byId: ReadonlyMap<string, AutoDelegation>;
};

const retryRootOf = ({ delegation, byId }: RootParams): AutoDelegation => {
  const seen = new Set<string>([delegation.id]);
  let current = delegation;
  while (current.retryOf !== null) {
    const earlier = byId.get(current.retryOf);
    if (earlier === undefined || seen.has(earlier.id)) {
      return current;
    }
    seen.add(earlier.id);
    current = earlier;
  }
  return current;
};

export const attemptsOf = ({
  delegations,
}: Params): ReadonlyArray<ReadonlyArray<AutoDelegation>> => {
  const byId = new Map<string, AutoDelegation>(
    delegations.map((delegation) => [delegation.id, delegation]),
  );
  const groups = new Map<string, Array<AutoDelegation>>();
  for (const delegation of delegations) {
    const root = retryRootOf({ delegation, byId });
    const group = groups.get(root.id);
    if (group === undefined) {
      groups.set(root.id, [delegation]);
      continue;
    }
    group.push(delegation);
  }
  return [...groups.values()].map((group) =>
    [...group].sort((first, second) => first.createdAt - second.createdAt),
  );
};
