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

export const askedLineOf = ({ asked, text }: Params): string | null => {
  if (asked === null) {
    return null;
  }
  const said = plainOf({ line: asked });
  const lines = [text, doneTextOf({ text }) ?? text];
  return lines.some((line) => plainOf({ line }) === said) ? null : asked;
};
