type Params = {
  readonly text: string;
};

const ALNUM = /^[\p{L}\p{N}]$/u;

type CharParams = {
  readonly ch: string;
};

const isAlnum = ({ ch }: CharParams): boolean => ALNUM.test(ch);

export const trimEdges = ({ text }: Params): string => {
  const chars = [...text];
  let from = 0;
  let to = chars.length;
  while (from < to && !isAlnum({ ch: chars[from] ?? '' })) {
    from += 1;
  }
  while (to > from && !isAlnum({ ch: chars[to - 1] ?? '' })) {
    to -= 1;
  }
  return chars.slice(from, to).join('');
};
