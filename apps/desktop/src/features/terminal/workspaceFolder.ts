import { commonFolderOf } from '../../shared/utils/nativePath/commonFolderOf';
import { isPathInside } from '../../shared/utils/nativePath/isPathInside';
import { isSamePlace } from '../../shared/utils/nativePath/isSamePlace';
import { parentFolderOf } from '../../shared/utils/nativePath/parentFolderOf';

export type FolderRoot = {
  readonly path: string;
  readonly isStarred: boolean;
};

type FolderParams = {
  readonly roots: ReadonlyArray<FolderRoot>;
  readonly home: string | null;
  readonly override: string | null;
};

type CommonParams = {
  readonly paths: ReadonlyArray<string>;
};

type BelowParams = {
  readonly folder: string;
  readonly home: string | null;
};

const commonParent = ({ paths }: CommonParams): string | null => {
  const parents = paths.map((path) => parentFolderOf({ path }));
  const known = parents.filter((parent) => parent !== null);
  return known.length === parents.length ? commonFolderOf({ paths: known }) : null;
};

const isBelowHome = ({ folder, home }: BelowParams): boolean =>
  home === null ||
  (isPathInside({ path: folder, root: home }) && !isSamePlace({ path: folder, other: home }));

export const workspaceFolder = ({ roots, home, override }: FolderParams): string | null => {
  if (override !== null && override.trim() !== '') {
    return override;
  }
  const parent = commonParent({ paths: roots.map((root) => root.path) });
  if (parent !== null && isBelowHome({ folder: parent, home })) {
    return parent;
  }
  const starred = roots.find((root) => root.isStarred);
  return (starred ?? roots[0])?.path ?? null;
};
