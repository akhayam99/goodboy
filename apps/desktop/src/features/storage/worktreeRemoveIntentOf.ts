import type { StorageFolder, StorageFolderStatus } from '../../store/slices/storage/types';
import type { WorktreeRemoveIntent } from '../actions/kinds/worktree';

type Params = {
  readonly folder: StorageFolder;
  readonly status: StorageFolderStatus;
};

export const worktreeRemoveIntentOf = ({ folder, status }: Params): WorktreeRemoveIntent | null => {
  if (status === 'safe' && folder.origin !== 'in-use') {
    return 'safe';
  }
  if (status === 'dirty' || status === 'unavailable') {
    return 'force';
  }
  return status === 'not-tracked' ? 'untracked' : null;
};
