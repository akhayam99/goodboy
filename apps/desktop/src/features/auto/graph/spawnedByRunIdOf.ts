import type { AutoDelegation } from '@goodboy/db';

type Params = {
  readonly delegation: AutoDelegation;
};

export const spawnedByRunIdOf = ({ delegation }: Params): string | null =>
  delegation.spawnedByRunId;
