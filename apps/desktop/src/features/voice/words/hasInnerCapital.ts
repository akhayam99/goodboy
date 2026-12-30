type Params = {
  readonly word: string;
};

const INNER_CAPITAL = /\p{L}\p{Lu}/u;

export const hasInnerCapital = ({ word }: Params): boolean => INNER_CAPITAL.test(word);
