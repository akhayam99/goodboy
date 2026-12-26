type Params = {
  readonly words: ReadonlyArray<string>;
};

export const joinWords = ({ words }: Params): string => {
  const last = words[words.length - 1];
  if (words.length < 2 || last === undefined) {
    return words.join('');
  }
  return `${words.slice(0, -1).join(', ')} and ${last}`;
};
