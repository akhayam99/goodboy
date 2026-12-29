import { isAbsolutePath } from '@goodboy/types/helpers';
import { isWindowsPath } from './nativePath/isWindowsPath';
import { relativePathOf } from './nativePath/relativePathOf';

export const displayPath = (absPath: string, workingDir: string | null | undefined): string => {
  if (workingDir == null || workingDir === '') {
    return absPath;
  }
  if (!isAbsolutePath({ path: absPath })) {
    return isWindowsPath({ path: workingDir }) ? absPath.replaceAll('\\', '/') : absPath;
  }
  const relative = relativePathOf({ path: absPath, root: workingDir });
  return relative === null || relative === '' ? absPath : relative;
};
