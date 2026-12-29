import { isWindowsPath } from '../../utils/nativePath/isWindowsPath';
import { relativePathOf } from '../../utils/nativePath/relativePathOf';

type Params = {
  readonly path: string;
  readonly home: string | null;
};

export const tildePath = ({ path, home }: Params): string => {
  if (home === null || home === '') {
    return path;
  }
  const below = relativePathOf({ path, root: home });
  if (below === null) {
    return path;
  }
  const separator = isWindowsPath({ path }) ? '\\' : '/';
  return ['~', ...below.split('/').filter((part) => part !== '')].join(separator);
};
