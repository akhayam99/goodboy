type Params = {
  readonly text: string;
};

export type WordSpan = {
  readonly word: string;
  readonly from: number;
  readonly to: number;
};

const WORD = /[\p{L}\p{N}]+/gu;
const MARKS = /\p{M}/gu;

export const wordSpansOf = ({ text }: Params): ReadonlyArray<WordSpan> =>
  [...text.matchAll(WORD)].map((match) => ({
    word: match[0].normalize('NFD').replace(MARKS, '').toLowerCase(),
    from: match.index,
    to: match.index + match[0].length,
  }));
