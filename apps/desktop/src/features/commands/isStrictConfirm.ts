import { confirmVerbsOf } from './confirmVerbsOf';
import { wordsOf } from './resolve/wordsOf';

type Params = {
  readonly text: string;
  readonly verb: string;
};

const STRICT_WORDS: ReadonlySet<string> = new Set(['yes', 'si', 'confirm', 'conferma']);

export const isStrictConfirm = ({ text, verb }: Params): boolean => {
  const words = wordsOf({ text });
  if (words.length === 0) {
    return false;
  }
  const verbs = confirmVerbsOf({ verb });
  if (verbs.includes(words.join(' '))) {
    return true;
  }
  return words.every((word) => STRICT_WORDS.has(word) || verbs.includes(word));
};
