import { doneTextOf } from './doneTextOf';

type Params = {
  readonly asked: string | null;
  readonly text: string;
};

type LineParams = {
  readonly line: string;
};

const plainOf = ({ line }: LineParams): string =>
  line
    .trim()
    .replace(/[.!?]+$/, '')
    .toLowerCase();

const doneOf = ({ line }: LineParams): string => {
  const lower = line.toLowerCase();
  return doneTextOf({ text: `${lower.charAt(0).toUpperCase()}${lower.slice(1)}` }) ?? line;
};

export const askedLineOf = ({ asked, text }: Params): string | null => {
  if (asked === null) {
    return null;
  }
  const shown = plainOf({ line: text });
  const sentences = [asked, doneOf({ line: asked })];
  return sentences.some((line) => plainOf({ line }) === shown) ? null : asked;
};
