import { ANSI_PATTERN } from './ansiPattern';

type Params = {
  readonly text: string;
  readonly count: number;
};

export const lastLinesOf = ({ text, count }: Params): ReadonlyArray<string> =>
  text
    .replace(ANSI_PATTERN, '')
    .split(/\r?\n|\r/)
    .map((line) => line.trimEnd())
    .filter((line) => line.trim() !== '')
    .slice(-count);
