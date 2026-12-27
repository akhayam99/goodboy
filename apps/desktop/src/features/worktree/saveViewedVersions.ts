import { invokeCommand } from '../../shared/lib/invokeCommand';

type Params = {
  readonly worktreePath: string;
  readonly paths: ReadonlyArray<string>;
};

export const saveViewedVersions = ({
  worktreePath,
  paths,
}: Params): Promise<Readonly<Record<string, string>>> =>
  invokeCommand<Readonly<Record<string, string>>>('worktree_save_viewed', { worktreePath, paths });
