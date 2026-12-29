type Params = {
  readonly text: string;
};

const QUOTE = /^\s*>\s?/;

export const ownWordsOf = ({ text }: Params): string => {
  const lines = text.split('\n');
  const own = lines.filter((line) => !QUOTE.test(line)).join('\n');
  return own.trim() === '' ? lines.map((line) => line.replace(QUOTE, '')).join('\n') : own;
};
