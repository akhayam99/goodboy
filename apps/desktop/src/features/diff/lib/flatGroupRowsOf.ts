import type { FileDiff } from '@goodboy/types';
import { fileRowOf } from './fileRowOf';
import type { TreeRow } from './changeTree';

type Params = {
  readonly id: string;
  readonly label: string;
  readonly files: ReadonlyArray<FileDiff>;
  readonly hint?: string | null;
  readonly isGroup?: boolean;
};

export const flatGroupRowsOf = ({
  id,
  label,
  files,
  hint = null,
  isGroup = false,
}: Params): ReadonlyArray<TreeRow> =>
  files.length === 0
    ? []
    : [
        {
          kind: 'folder',
          id,
          parentId: null,
          label,
          depth: 0,
          isGroup,
          hint,
          fileCount: files.length,
          additions: files.reduce((sum, file) => sum + file.additions, 0),
          deletions: files.reduce((sum, file) => sum + file.deletions, 0),
          paths: files.map((file) => file.path),
        },
        ...files.map((file) => fileRowOf({ file, parentId: id, depth: 1, isFlat: true })),
      ];
