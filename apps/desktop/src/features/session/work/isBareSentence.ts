import { answerPartsOf } from './answerPartsOf';

type Params = {
  readonly text: string;
};

const FILLERS: ReadonlySet<string> = new Set([
  'a',
  'and',
  'as',
  'at',
  'branch',
  'commit',
  'from',
  'in',
  'is',
  'it',
  'now',
  'of',
  'on',
  'the',
  'to',
  'with',
]);

const MOST_LOOSE_WORDS = 1;

export const isBareSentence = ({ text }: Params): boolean => {
  const parts = answerPartsOf({ text });
  if (!parts.some((part) => part.kind === 'code')) {
    return false;
  }
  const words = parts
    .filter((part) => part.kind === 'text')
    .flatMap((part) => part.text.toLowerCase().match(/[\p{L}\d']+/gu) ?? [])
    .filter((word) => !FILLERS.has(word));
  return words.length <= MOST_LOOSE_WORDS;
};
