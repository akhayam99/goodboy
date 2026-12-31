type Params = {
  readonly body: string;
};

const PREAMBLE = /^(set\s+-|cd\s+"?\$\(dirname\b)/;

export const commandLinesOf = ({ body }: Params): ReadonlyArray<string> =>
  body
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#') && !PREAMBLE.test(line));
