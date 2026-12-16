type Params = {
  readonly text: string;
};

const MARKS = /\p{M}/gu;
const NON_ALNUM = /[^\p{L}\p{N}]/gu;

export const foldOf = ({ text }: Params): string =>
  text.normalize('NFD').replace(MARKS, '').toLowerCase().replace(NON_ALNUM, '');
