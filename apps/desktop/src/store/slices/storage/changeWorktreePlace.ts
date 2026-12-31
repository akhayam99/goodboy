import { getSetting } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  prepareWorktreePlace,
  reloadWorktreePlaces,
  type WorktreePlace,
} from '../../../features/worktree/worktreePlace';
import {
  SETTING_WORKTREE_PLACES,
  worktreePlacesValueOf,
} from '../../../features/worktree/worktreePlacesValue';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly path: string | null;
};

export const changeWorktreePlace = ({ get }: Pick<SliceDeps, 'get'>) => {
  return async ({ path }: Params): Promise<WorktreePlace> => {
    const chosen = path === null ? null : await prepareWorktreePlace({ path });
    const raw = await getSetting(tauriDatabase, SETTING_WORKTREE_PLACES);
    const isWritten = await get().swapSetting({
      key: SETTING_WORKTREE_PLACES,
      expected: raw,
      value: worktreePlacesValueOf({ raw, chosen }),
    });
    if (!isWritten) {
      throw new Error('Another window changed this folder. Try again.');
    }
    return reloadWorktreePlaces();
  };
};
