import type { AutoDelegation } from '@goodboy/db';

type Params = {
  readonly delegation: Pick<AutoDelegation, 'request'>;
};

export const permissionGrantsOf = ({ delegation }: Params): ReadonlyArray<string> => {
  const stored = delegation.request['permissionOnceAllows'];
  return Array.isArray(stored)
    ? stored.filter((grant): grant is string => typeof grant === 'string')
    : [];
};
