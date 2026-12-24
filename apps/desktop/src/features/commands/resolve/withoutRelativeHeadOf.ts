type Params = {
  readonly spoken: string;
};

const HEADS: ReadonlyArray<ReadonlyArray<string>> = [
  ['the', 'one', 'that'],
  ['the', 'one', 'which'],
  ['the', 'ones', 'that'],
  ['one', 'that'],
  ['quello', 'che'],
  ['quella', 'che'],
  ['quelli', 'che'],
  ['quelle', 'che'],
];

export const withoutRelativeHeadOf = ({ spoken }: Params): string => {
  const words = spoken.split(' ').filter((word) => word !== '');
  const head = HEADS.find(
    (candidate) =>
      words.length > candidate.length &&
      candidate.every((word, index) => words[index]?.toLowerCase() === word),
  );
  return head === undefined ? spoken : words.slice(head.length).join(' ');
};
