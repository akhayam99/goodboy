import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { PersonWrite } from './personWrite';

type Params = {
  readonly worktreePath: string;
  readonly branch: string;
  readonly head: string;
  readonly baseBranch: string | null;
  readonly path: string;
};

export type FileVersion = {
  readonly oid: string;
  readonly mode: string;
};

export type RestoredFile = {
  readonly before: FileVersion | null;
  readonly after: FileVersion | null;
  readonly heldAs?: string;
};

export type FileRestoreOutcome =
  | (RestoredFile & { readonly kind: 'restored' })
  | { readonly kind: 'sameAlready' }
  | { readonly kind: 'changedSince' }
  | { readonly kind: 'branchMoved' }
  | { readonly kind: 'midOperation' }
  | { readonly kind: 'folderReplaced' };

export const restoreFile = ({
  worktreePath,
  branch,
  head,
  baseBranch,
  path,
}: Params): Promise<PersonWrite<FileRestoreOutcome>> =>
  invokeCommand<PersonWrite<FileRestoreOutcome>>('worktree_restore_file', {
    args: { worktreePath, branch, head, baseBranch, path },
  });
