import type { AutoDelegation } from '@goodboy/db';
import { textField } from '../auto/chat/readJson';
import type { BranchPlace } from './branchHolderOf';

type Params = {
  readonly delegation: AutoDelegation;
};

export const delegationPlaceOf = ({ delegation }: Params): BranchPlace | null => {
  const projectId = textField({ source: delegation.target, key: 'projectId' });
  const branch = textField({ source: delegation.target, key: 'branch' });
  return projectId === null || branch === null || branch === '' ? null : { projectId, branch };
};
