import type { AutoDelegation } from '@goodboy/db';

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

export const leadRunsOf = ({ delegations }: Params): string =>
  [
    ...new Set(
      delegations.flatMap((delegation) =>
        delegation.spawnedByRunId === null ? [] : [delegation.spawnedByRunId],
      ),
    ),
  ].join(' ');
