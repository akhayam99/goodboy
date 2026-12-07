import { isWindowsPath } from './isWindowsPath';
import { windowsKeysOf } from './windowsKeysOf';

type Params = {
  readonly left: string;
  readonly right: string;
};

export const isSamePath = ({ left, right }: Params): boolean => {
  if (!isWindowsPath({ path: left }) || !isWindowsPath({ path: right })) {
    return left === right;
  }
  const leftKeys = windowsKeysOf({ path: left });
  const rightKeys = windowsKeysOf({ path: right });
  return (
    leftKeys.length === rightKeys.length && leftKeys.every((key, index) => key === rightKeys[index])
  );
};
