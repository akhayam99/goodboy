import { confirmVerbsOf } from './confirmVerbsOf';
import { wordsOf } from './resolve/wordsOf';

type Params = {
  readonly text: string;
  readonly verb: string;
};

export const holdsConfirmVerb = ({ text, verb }: Params): boolean => {
  const words = wordsOf({ text });
  const verbs = confirmVerbsOf({ verb });
  return verbs.includes(words.join(' ')) || words.some((word) => verbs.includes(word));
};
