import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { PersonWrite } from './personWrite';
import type { FileRestoreOutcome, RestoredFile } from './restoreFile';

type Params = RestoredFile & {
  readonly worktreePath: string;
  readonly branch: string;
  readonly path: string;
};

export const putBackFile = ({
  worktreePath,
  branch,
  path,
  before,
  after,
  heldAs,
}: Params): Promise<PersonWrite<FileRestoreOutcome>> =>
  invokeCommand<PersonWrite<FileRestoreOutcome>>('worktree_put_back_file', {
    args: { worktreePath, branch, path, before, after, heldAs: heldAs ?? null },
  });
