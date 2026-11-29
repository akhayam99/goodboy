import type { CaptureToken } from './captureParseTypes';

type Params = {
  readonly text: string;
};

const SPACES = /[\s​]+/u;
const COMBINING_MARKS = /[̀-ͯ]/g;
const APOSTROPHES = /[’ʼ]/g;
const TRAILING_MARKS: ReadonlySet<string> = new Set([',', ';', '!', '?', '.']);

const wordKeyOf = ({ text }: Params): string => {
  const folded = text
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(APOSTROPHES, "'")
    .toLowerCase();
  let end = folded.length;
  while (end > 0 && TRAILING_MARKS.has(folded.charAt(end - 1))) {
    end -= 1;
  }
  return folded.slice(0, end);
};

export const tokenizeCapture = ({ text }: Params): ReadonlyArray<CaptureToken> =>
  text
    .normalize('NFC')
    .split(SPACES)
    .filter((word) => word !== '')
    .map((word) => ({ text: word, key: wordKeyOf({ text: word }) }));
