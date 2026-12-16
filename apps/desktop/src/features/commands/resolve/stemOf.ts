type Params = {
  readonly word: string;
};

const MIN_STEM_LENGTH = 4;

export const stemOf = ({ word }: Params): string =>
  word.length >= MIN_STEM_LENGTH && word.endsWith('s') ? word.slice(0, -1) : word;
