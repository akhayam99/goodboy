import { invokeCommand } from '../../shared/lib/invokeCommand';

type Params = {
  readonly worktreePath: string;
};

export type UncommittedFile = {
  readonly path: string;
  readonly isUntracked: boolean;
  readonly content: string | null;
};

export type UncommittedFiles = {
  readonly branch: string | null;
  readonly head: string;
  readonly files: ReadonlyArray<UncommittedFile>;
  readonly isMidOperation: boolean;
};

export const uncommittedFiles = ({ worktreePath }: Params): Promise<UncommittedFiles> =>
  invokeCommand<UncommittedFiles>('worktree_uncommitted_files', { worktreePath });
