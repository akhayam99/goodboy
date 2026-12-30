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
  if (path === home) {
    return '~';
  }
  if (!isWindowsPath({ path: home })) {
    return path.startsWith(`${home}/`) ? `~${path.slice(home.length)}` : path;
  }
  const below = relativePathOf({ path, root: home });
  return below === null
    ? path
    : ['~', ...below.split('/').filter((part) => part !== '')].join('\\');
};
