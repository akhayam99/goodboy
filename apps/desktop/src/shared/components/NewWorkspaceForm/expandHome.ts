import { joinPath } from '../../utils/nativePath/joinPath';

type Params = {
  readonly text: string;
  readonly home: string | null;
};

const HOME_START = /^~(?:[\\/]|$)/;

export const expandHome = ({ text, home }: Params): string => {
  const trimmed = text.trim();
  if (home === null || !HOME_START.test(trimmed)) {
    return trimmed;
  }
  const below = trimmed.slice(2);
  return below === '' ? home : joinPath({ base: home, parts: [below] });
};
