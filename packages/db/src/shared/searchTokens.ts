import { wordsOf } from './wordsOf';

type TextParams = {
  readonly text: string;
};

const MAX_TOKENS = 12;

export const searchTokens = ({ text }: TextParams): ReadonlyArray<string> =>
  wordsOf({ text }).slice(0, MAX_TOKENS);
