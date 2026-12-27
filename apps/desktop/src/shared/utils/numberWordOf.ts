type Params = {
  readonly count: number;
};

const WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
] as const;

export const numberWordOf = ({ count }: Params): string => WORDS[count] ?? String(count);
