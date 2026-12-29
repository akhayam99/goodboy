import { isWindowsPath } from './isWindowsPath';
import { windowsKeysOf } from './windowsKeysOf';

type Params = {
  readonly path: string;
  readonly root: string;
};

export const isPathInside = ({ path, root }: Params): boolean => {
  if (!isWindowsPath({ path }) || !isWindowsPath({ path: root })) {
    const prefix = root.endsWith('/') ? root : `${root}/`;
    return path === root || path.startsWith(prefix);
  }
  const pathKeys = windowsKeysOf({ path });
  const rootKeys = windowsKeysOf({ path: root });
  return (
    pathKeys.length >= rootKeys.length && rootKeys.every((key, index) => key === pathKeys[index])
  );
};
