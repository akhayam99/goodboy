type Params = {
  readonly lines: ReadonlyArray<string>;
  readonly max: number;
};

export const newestLinesOf = ({ lines, max }: Params): ReadonlyArray<string> => {
  let total = 0;
  let first = lines.length;
  while (first > 0) {
    const length = lines[first - 1]?.length ?? 0;
    if (first < lines.length && total + length > max) {
      break;
    }
    total += length;
    first -= 1;
  }
  return lines.slice(first);
};
