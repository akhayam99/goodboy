import { invokeCommand } from '../../shared/lib/invokeCommand';

export type WorktreePlace = {
  readonly path: string | null;
  readonly isThere: boolean;
  readonly hasLostMark: boolean;
  readonly defaultPath: string | null;
};

type PathParams = {
  readonly path: string;
};

type RepoParams = {
  readonly repoPath: string;
};

export const readWorktreePlace = async (): Promise<WorktreePlace> =>
  invokeCommand<WorktreePlace>('worktree_place');

export const prepareWorktreePlace = async ({ path }: PathParams): Promise<string> =>
  invokeCommand<string>('worktree_place_prepare', { path });

export const reloadWorktreePlaces = async (): Promise<WorktreePlace> =>
  invokeCommand<WorktreePlace>('worktree_places_reload');

export const newWorktreesParent = async ({ repoPath }: RepoParams): Promise<string> =>
  invokeCommand<string>('worktree_new_parent', { repoPath });
