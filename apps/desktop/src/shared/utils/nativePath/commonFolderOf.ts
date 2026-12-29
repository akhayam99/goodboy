import { isPathInside } from './isPathInside';
import { parentFolderOf } from './parentFolderOf';

type Params = {
  readonly paths: ReadonlyArray<string>;
};

export const commonFolderOf = ({ paths }: Params): string | null => {
  let common = paths[0] ?? null;
  for (const path of paths) {
    while (common !== null && !isPathInside({ path, root: common })) {
      common = parentFolderOf({ path: common });
    }
  }
  return common;
};
