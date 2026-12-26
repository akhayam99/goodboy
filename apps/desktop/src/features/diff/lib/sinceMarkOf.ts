import { diffSinceViewed } from '../../worktree/diffSinceViewed';
import type { SinceMark } from '../components/DiffView/types';
import type { ReviewedMark } from './reviewedFiles';
import { sinceFileOf } from './sinceFileOf';

type Params = {
  readonly mark: ReviewedMark;
  readonly path: string;
  readonly worktreePath: string | null;
};

export const sinceMarkOf = ({ mark, path, worktreePath }: Params): SinceMark => ({
  at: mark.at ?? null,
  isKept: mark.blob !== undefined && worktreePath !== null,
  read: async ({ file }) => {
    if (mark.blob === undefined || worktreePath === null) {
      return null;
    }
    const patch = await diffSinceViewed({ worktreePath, path, blob: mark.blob });
    return patch === null ? null : sinceFileOf({ file, patch });
  },
});
