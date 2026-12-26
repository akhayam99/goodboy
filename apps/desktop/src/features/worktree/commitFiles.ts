import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { PersonWrite } from './personWrite';
import type { UncommittedFile } from './uncommittedFiles';

type Params = {
  readonly worktreePath: string;
  readonly branch: string;
  readonly head: string;
  readonly files: ReadonlyArray<UncommittedFile>;
  readonly message: string;
};

export type CommitFilesOutcome =
  | { readonly kind: 'committed'; readonly sha: string }
  | { readonly kind: 'branchMoved' }
  | { readonly kind: 'midOperation' }
  | { readonly kind: 'filesChanged'; readonly paths: ReadonlyArray<string> }
  | { readonly kind: 'refused'; readonly output: string };

export const commitFiles = ({
  worktreePath,
  branch,
  head,
  files,
  message,
}: Params): Promise<PersonWrite<CommitFilesOutcome>> =>
  invokeCommand<PersonWrite<CommitFilesOutcome>>('worktree_commit_files', {
    args: { worktreePath, branch, head, files, message },
  });
