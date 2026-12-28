import type { AutoDelegation } from '@goodboy/db';
import { isConfinedWriterRole } from '../../store/slices/turn/isConfinedWriterRole';

type Params = {
  readonly delegation: Pick<AutoDelegation, 'role' | 'target'>;
};

export const folderPathOf = ({ delegation }: Params): string | null => {
  const path = delegation.target['worktreePath'];
  return isConfinedWriterRole({ role: delegation.role }) && typeof path === 'string' && path !== ''
    ? path
    : null;
};
