import type { AutoDelegation } from '@goodboy/db';
import { isConfinedWriterRole } from '../../store/slices/turn/isConfinedWriterRole';

type Params = {
  readonly delegation: Pick<AutoDelegation, 'role' | 'target'>;
};

const GIT_ROLE = 'git';

export const folderPathOf = ({ delegation }: Params): string | null => {
  const { role, target } = delegation;
  const path = target['worktreePath'];
  const isFolderChanged = role === GIT_ROLE || isConfinedWriterRole({ role });
  return isFolderChanged && typeof path === 'string' && path !== '' ? path : null;
};
