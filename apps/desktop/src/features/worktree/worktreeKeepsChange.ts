import { invokeCommand } from '../../shared/lib/invokeCommand';

type Params = {
  readonly worktreePath: string;
  readonly path: string;
};

export const worktreeKeepsChange = async ({ worktreePath, path }: Params): Promise<boolean> =>
  (await invokeCommand<boolean>('worktree_keeps_change', { worktreePath, path })) === true;
