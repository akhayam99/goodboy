type Params = {
  readonly text: string;
};

const MARKS = /\p{M}/gu;
const NOT_A_WORD = /[^\p{L}\p{N}]/u;

export const wordsOf = ({ text }: Params): ReadonlyArray<string> =>
  text
    .normalize('NFD')
    .replace(MARKS, '')
    .toLowerCase()
    .split(NOT_A_WORD)
    .filter((word) => word !== '');
