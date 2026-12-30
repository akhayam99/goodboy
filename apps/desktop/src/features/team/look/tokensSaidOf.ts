import { isTokenInWord, wordsOf } from '@goodboy/db/meetings';

type Params = {
  readonly text: string;
  readonly tokens: ReadonlyArray<string>;
};

export const tokensSaidOf = ({ text, tokens }: Params): ReadonlyArray<string> => {
  const words = wordsOf({ text });
  return tokens.filter((token) => words.some((word) => isTokenInWord({ token, word })));
};
