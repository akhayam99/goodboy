import type { StorageFolder, StorageFolderStatus } from '../../store/slices/storage/types';
import type { WorktreeRemoveIntent } from '../actions/kinds/worktree';
import { isOfAnotherRepository } from './isOfAnotherRepository';
import { isPlaceAway } from './isPlaceAway';
import { isUsedByProject } from './isUsedByProject';

type Params = {
  readonly folder: StorageFolder;
  readonly status: StorageFolderStatus;
};

export const worktreeRemoveIntentOf = ({ folder, status }: Params): WorktreeRemoveIntent | null => {
  if (isPlaceAway({ folder }) || isUsedByProject({ folder })) {
    return null;
  }
  if (status === 'safe' && folder.origin !== 'in-use') {
    return 'safe';
  }
  if (status === 'dirty' || status === 'unavailable') {
    return 'force';
  }
  return status === 'not-tracked' && !isOfAnotherRepository({ folder }) ? 'untracked' : null;
};
