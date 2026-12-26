import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { PersonWrite } from './personWrite';

type Params = {
  readonly worktreePath: string;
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
};

export type FileRestoreOutcome =
  | (RestoredFile & { readonly kind: 'restored' })
  | { readonly kind: 'sameAlready' }
  | { readonly kind: 'changedSince' };

export const restoreFile = ({
  worktreePath,
  baseBranch,
  path,
}: Params): Promise<PersonWrite<FileRestoreOutcome>> =>
  invokeCommand<PersonWrite<FileRestoreOutcome>>('worktree_restore_file', {
    args: { worktreePath, baseBranch, path },
  });
