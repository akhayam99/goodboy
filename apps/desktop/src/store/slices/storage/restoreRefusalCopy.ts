import { PLACE_AWAY_REASON } from '../../../features/worktree/placeAwayReason';
import type { WorktreeRestoreRefusal } from '../../../features/worktree/worktreeRestoreRefusal';
import { cleanedPlace } from '../../../shared/platform/cleanedPlace';

export const RESTORE_REFUSAL_COPY = {
  'outside-worktree-folder': 'the path is outside the Goodboy worktree folder',
  'place-away': PLACE_AWAY_REASON,
  'path-taken': 'a folder already exists there',
  'branch-missing': 'its branch no longer exists',
  'branch-in-use': 'its branch is checked out in another folder',
  'trash-missing': `the copy is no longer in ${cleanedPlace({ at: 'middle' })}`,
} as const satisfies Record<WorktreeRestoreRefusal, string>;
