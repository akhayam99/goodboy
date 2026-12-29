import { isWindowsPath } from '../../utils/nativePath/isWindowsPath';
import { joinPath } from '../../utils/nativePath/joinPath';

type Params = {
  readonly text: string;
  readonly home: string | null;
};

const HOME_START = /^~(?:\/|$)/;
const WINDOWS_HOME_START = /^~(?:[\\/]|$)/;

export const expandHome = ({ text, home }: Params): string => {
  const trimmed = text.trim();
  if (home === null) {
    return trimmed;
  }
  if (!isWindowsPath({ path: home })) {
    return HOME_START.test(trimmed) ? `${home}${trimmed.slice(1)}` : trimmed;
  }
  if (!WINDOWS_HOME_START.test(trimmed)) {
    return trimmed;
  }
  const below = trimmed.slice(2);
  return below === '' ? home : joinPath({ base: home, parts: [below] });
};
