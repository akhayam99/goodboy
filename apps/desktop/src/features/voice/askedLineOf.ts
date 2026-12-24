import { doneTextOf } from './doneTextOf';

type Params = {
  readonly asked: string | null;
  readonly text: string;
};

type LineParams = {
  readonly line: string;
};

const sameWordsKey = ({ line }: LineParams): string =>
  line
    .trim()
    .replace(/[.!?]+$/, '')
    .toLowerCase();

const doneFormOf = ({ line }: LineParams): string => {
  const lower = line.toLowerCase();
  return doneTextOf({ text: `${lower.charAt(0).toUpperCase()}${lower.slice(1)}` }) ?? line;
};

export const askedLineOf = ({ asked, text }: Params): string | null => {
  if (asked === null) {
    return null;
  }
  const shown = sameWordsKey({ line: text });
  const sentences = [asked, doneFormOf({ line: asked })];
  return sentences.some((line) => sameWordsKey({ line }) === shown) ? null : asked;
};
