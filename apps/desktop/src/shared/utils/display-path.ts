import { isAbsolutePath } from '@goodboy/types/helpers';
import { isWindowsPath } from './nativePath/isWindowsPath';
import { relativePathOf } from './nativePath/relativePathOf';

export const displayPath = (absPath: string, workingDir: string | null | undefined): string => {
  if (workingDir == null || workingDir === '') {
    return absPath;
  }
  if (!isWindowsPath({ path: workingDir })) {
    const root = workingDir.endsWith('/') ? workingDir : `${workingDir}/`;
    return absPath.startsWith(root) ? absPath.slice(root.length) : absPath;
  }
  if (!isAbsolutePath({ path: absPath })) {
    return absPath.replaceAll('\\', '/');
  }
  const relative = relativePathOf({ path: absPath, root: workingDir });
  return relative === null || relative === '' ? absPath : relative;
};
