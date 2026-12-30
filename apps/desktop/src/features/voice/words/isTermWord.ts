import { hasInnerCapital } from './hasInnerCapital';

type Params = {
  readonly heard: ReadonlyArray<string>;
  readonly word: string;
  readonly isAtSentenceStart: boolean;
  readonly everyday: ReadonlySet<string>;
};

type JoinedParams = Pick<Params, 'word' | 'everyday'>;

const MIN_PART_LETTERS = 3;
const LONG_PART_LETTERS = 6;
const JOINT = /[_-]/u;

const isJoinedTerm = ({ word, everyday }: JoinedParams): boolean => {
  const parts = word.toLowerCase().split(JOINT);
  return (
    parts.every((part) => part.length >= MIN_PART_LETTERS) &&
    parts.some((part) => !everyday.has(part))
  );
};

export const isTermWord = ({ heard, word, isAtSentenceStart, everyday }: Params): boolean => {
  const plain = word.toLowerCase();
  if (everyday.has(plain)) {
    return false;
  }
  if (JOINT.test(word)) {
    return isJoinedTerm({ word, everyday });
  }
  const isNewWord = heard.length > 1 || heard.join('').toLowerCase() !== plain;
  if (hasInnerCapital({ word })) {
    return isNewWord || word !== word.toUpperCase();
  }
  if (isNewWord && !isAtSentenceStart && /^\p{Lu}/u.test(word)) {
    return true;
  }
  return (
    heard.length > 1 &&
    heard.some((part) => part.length >= LONG_PART_LETTERS && !everyday.has(part.toLowerCase()))
  );
};
