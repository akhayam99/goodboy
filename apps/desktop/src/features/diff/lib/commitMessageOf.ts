import { baseNameOf } from '@goodboy/types/helpers';
import type { RestoredFile } from '../../../store/slices/folder-writes/state';
import type { UncommittedFile } from '../../worktree/uncommittedFiles';

type RestoredParams = {
  readonly file: UncommittedFile;
  readonly restored: ReadonlyArray<RestoredFile>;
};

type Params = {
  readonly files: ReadonlyArray<UncommittedFile>;
  readonly restored: ReadonlyArray<RestoredFile>;
};

export const restoredFromOf = ({ file, restored }: RestoredParams): string | null =>
  restored.find((entry) => entry.path === file.path && entry.content === file.content)?.base ??
  null;

export const commitMessageOf = ({ files, restored }: Params): string => {
  const [first] = files;
  const bases = new Set(files.map((file) => restoredFromOf({ file, restored })));
  const [base] = bases;
  if (first === undefined || bases.size !== 1 || base === null || base === undefined) {
    return '';
  }
  return files.length === 1
    ? `Restore ${baseNameOf({ path: first.path })} from ${base}`
    : `Restore ${files.length} files from ${base}`;
};
