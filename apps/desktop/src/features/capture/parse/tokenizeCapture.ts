import type { CaptureToken } from './captureParseTypes';

type Params = {
  readonly text: string;
};

type Trimmed = {
  readonly key: string;
  readonly cut: number;
};

const WORDS = /[^\s​]+/gu;
const COMBINING_MARKS = /[̀-ͯ]/g;
const APOSTROPHES = /[’ʼ]/g;
const TRAILING_MARKS: ReadonlySet<string> = new Set([',', ';', ':', '!', '?', '.', ')']);

const trimmedKeyOf = ({ text }: Params): Trimmed => {
  let end = text.length;
  while (end > 0 && TRAILING_MARKS.has(text.charAt(end - 1))) {
    end -= 1;
  }
  return {
    key: text
      .slice(0, end)
      .normalize('NFD')
      .replace(COMBINING_MARKS, '')
      .replace(APOSTROPHES, "'")
      .toLowerCase(),
    cut: text.length - end,
  };
};

export const tokenizeCapture = ({ text }: Params): ReadonlyArray<CaptureToken> =>
  Array.from(text.matchAll(WORDS), (found) => {
    const word = found[0];
    const { key, cut } = trimmedKeyOf({ text: word });
    const end = found.index + word.length;
    return { text: word, key, start: found.index, end: end - cut, hasStop: cut > 0 };
  });
