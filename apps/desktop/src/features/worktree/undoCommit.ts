import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { PersonWrite } from './personWrite';

type Params = {
  readonly worktreePath: string;
  readonly branch: string;
  readonly sha: string;
};

export type UndoCommitOutcome = {
  readonly kind: 'undone' | 'branchMoved' | 'online';
};

export const undoCommit = ({
  worktreePath,
  branch,
  sha,
}: Params): Promise<PersonWrite<UndoCommitOutcome>> =>
  invokeCommand<PersonWrite<UndoCommitOutcome>>('worktree_undo_commit', {
    args: { worktreePath, branch, sha },
  });
