import type { FileDiff } from '@goodboy/types';
import type { TreeFileRow } from './changeTree';
import { fileKindOf } from './fileStatus';

type Params = {
  readonly file: FileDiff;
  readonly parentId: string | null;
  readonly depth: number;
  readonly isFlat?: boolean;
};

type FileParams = {
  readonly file: FileDiff;
};

const movedFromOf = ({ file }: FileParams): string | null =>
  file.status === 'renamed' && file.oldPath !== undefined && file.oldPath !== file.path
    ? file.oldPath
    : null;

const flatRowFolderOf = ({ file: { path } }: FileParams): string | null => {
  const slash = path.lastIndexOf('/');
  return slash < 0 ? null : path.slice(0, slash);
};

export const fileRowOf = ({ file, parentId, depth, isFlat = false }: Params): TreeFileRow => ({
  kind: 'file',
  id: file.path,
  parentId,
  name: file.path.slice(file.path.lastIndexOf('/') + 1),
  depth,
  file,
  fileKind: fileKindOf(file.path),
  fromPath: movedFromOf({ file }),
  dir: isFlat ? flatRowFolderOf({ file }) : null,
});
