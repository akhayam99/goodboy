import { isCommandLine } from './isCommandLine';

type Params = {
  readonly body: string;
};

export const commandLinesOf = ({ body }: Params): ReadonlyArray<string> =>
  body
    .split(/\r?\n/)
    .filter((line) => isCommandLine({ line }))
    .map((line) => line.trim());
