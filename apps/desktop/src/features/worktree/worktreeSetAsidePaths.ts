import { invokeCommand } from '../../shared/lib/invokeCommand';

export type SetAsidePathsParams = {
  readonly worktreePath: string;
  readonly base: string;
  readonly paths: ReadonlyArray<string>;
  readonly message: string;
};

export type SetAsidePaths = {
  readonly patch: string;
  readonly head: string;
  readonly isCommitted: boolean;
};

export const worktreeSetAsidePaths = async ({
  worktreePath,
  base,
  paths,
  message,
}: SetAsidePathsParams): Promise<SetAsidePaths> => {
  return invokeCommand<SetAsidePaths>('worktree_set_aside_paths', {
    args: { worktreePath, base, paths, message },
  });
};
