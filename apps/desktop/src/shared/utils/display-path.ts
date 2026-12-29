import { isPathInside } from './nativePath/isPathInside';
import { isWindowsPath } from './nativePath/isWindowsPath';
import { pathSegmentsOf } from './nativePath/pathSegmentsOf';

export const displayPath = (absPath: string, workingDir: string | null | undefined): string => {
  if (!workingDir) {
    return absPath;
  }
  if (isWindowsPath({ path: absPath }) && isWindowsPath({ path: workingDir })) {
    const rest = pathSegmentsOf({ path: absPath }).slice(
      pathSegmentsOf({ path: workingDir }).length,
    );
    const isBelow = rest.length > 0 && isPathInside({ path: absPath, root: workingDir });
    return isBelow ? rest.join('/') : absPath;
  }
  const root = workingDir.endsWith('/') ? workingDir : `${workingDir}/`;
  return absPath.startsWith(root) ? absPath.slice(root.length) : absPath;
};
