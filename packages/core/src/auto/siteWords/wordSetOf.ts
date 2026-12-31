type Params = {
  readonly lines: ReadonlyArray<string>;
};

export const wordSetOf = ({ lines }: Params): ReadonlySet<string> =>
  new Set(lines.flatMap((line) => line.split(' ')));
