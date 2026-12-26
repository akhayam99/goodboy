import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { PersonWrite } from './personWrite';
import type { FileRestoreOutcome, RestoredFile } from './restoreFile';

type Params = RestoredFile & {
  readonly worktreePath: string;
  readonly path: string;
};

export const putBackFile = ({
  worktreePath,
  path,
  before,
  after,
}: Params): Promise<PersonWrite<FileRestoreOutcome>> =>
  invokeCommand<PersonWrite<FileRestoreOutcome>>('worktree_put_back_file', {
    args: { worktreePath, path, before, after },
  });
