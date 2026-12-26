import type { AutoDelegation } from '@goodboy/db';

type Params = {
  readonly delegation: AutoDelegation;
};

export const mergeQueueKeyOf = ({ delegation }: Params): string => {
  const worktreePath = delegation.target['worktreePath'];
  return typeof worktreePath === 'string' ? worktreePath : delegation.id;
};
