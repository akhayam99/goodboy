import type { AutoDelegation } from '@goodboy/db';
import { textField } from '../chat/readJson';

type Params = {
  readonly delegation: AutoDelegation;
};

export const spawnedByRunIdOf = ({ delegation }: Params): string | null => {
  const source: unknown = delegation;
  return textField({ source, key: 'spawnedByRunId' });
};
