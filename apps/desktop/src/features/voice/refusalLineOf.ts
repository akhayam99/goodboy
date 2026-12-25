type Params = {
  readonly refusedWord: string;
  readonly word: string;
  readonly isCutOff: boolean;
  readonly isTalking: boolean;
};

export const refusalLineOf = ({ refusedWord, word, isCutOff, isTalking }: Params): string => {
  if (isCutOff) {
    return `I missed the start of “${refusedWord}”. Say it again.`;
  }
  return `“${refusedWord}” isn't enough. ${isTalking ? 'Say' : 'Type'} “${word}”.`;
};
