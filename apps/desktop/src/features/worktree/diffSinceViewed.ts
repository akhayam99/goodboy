import { invokeCommand } from '../../shared/lib/invokeCommand';

type Params = {
  readonly worktreePath: string;
  readonly path: string;
  readonly blob: string;
};

export const diffSinceViewed = ({ worktreePath, path, blob }: Params): Promise<string | null> =>
  invokeCommand<string | null>('worktree_diff_since_viewed', { worktreePath, path, blob });
