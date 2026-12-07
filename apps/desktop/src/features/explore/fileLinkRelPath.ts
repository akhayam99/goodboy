import { isWindowsPath } from '../../shared/utils/nativePath/isWindowsPath';
import { joinPath } from '../../shared/utils/nativePath/joinPath';
import { pathSegmentsOf } from '../../shared/utils/nativePath/pathSegmentsOf';

type Params = {
  readonly root: string;
  readonly baseDir: string;
  readonly path: string;
};

type NormalizeParams = {
  readonly segments: ReadonlyArray<string>;
};

const normalized = ({ segments }: NormalizeParams): ReadonlyArray<string> | null => {
  const stack: string[] = [];
  for (const segment of segments) {
    if (segment !== '..') {
      stack.push(segment);
      continue;
    }
    if (stack.length === 0) {
      return null;
    }
    stack.pop();
  }
  return stack;
};

export const fileLinkRelPath = ({ root, baseDir, path }: Params): string | null => {
  const rootSegments = normalized({ segments: pathSegmentsOf({ path: root }) });
  const isAbsolute = path.startsWith('/') || isWindowsPath({ path });
  const start = isAbsolute ? path : joinPath({ base: baseDir, parts: [path] });
  const target = normalized({ segments: pathSegmentsOf({ path: start }) });
  if (rootSegments === null || target === null || rootSegments.length === 0) {
    return null;
  }
  const isUnderRoot = rootSegments.every((segment, index) => target[index] === segment);
  if (!isUnderRoot || target.length <= rootSegments.length) {
    return null;
  }
  return target.slice(rootSegments.length).join('/');
};
