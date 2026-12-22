type Params = {
  readonly count: number;
};

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'] as const;

export const waitingAnswerOf = ({ count }: Params): string => {
  const word = WORDS[count] ?? String(count);
  return count === 1 ? `${word} session waits on you.` : `${word} sessions wait on you.`;
};
