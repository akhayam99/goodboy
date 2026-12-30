import { STOP_WORDS } from '../../commands/resolve/stopWords';
import { isOpeningWord } from '../isOpeningWord';
import { everydayWordsOf } from './everydayWordsOf';
import { hasInnerCapital } from './hasInnerCapital';

type Params = {
  readonly parts: ReadonlyArray<string>;
  readonly word: string;
  readonly isAtSentenceStart: boolean;
};

type TextParams = {
  readonly text: string;
};

const MIN_PART_LETTERS = 3;
const LONG_WORD_LETTERS = 7;
const JOINT = /[_-]/u;

const lettersOf = ({ text }: TextParams): string =>
  text.normalize('NFC').toLowerCase().replace(/[_-]/gu, '');

const isSafeAlone = ({ parts, word, isAtSentenceStart }: Params): boolean => {
  const heard = parts.join('');
  if (lettersOf({ text: heard }) === lettersOf({ text: word })) {
    return true;
  }
  return heard.length >= LONG_WORD_LETTERS || (!isAtSentenceStart && /^\p{Lu}/u.test(heard));
};

const isSafeTogether = ({ parts, word }: Omit<Params, 'isAtSentenceStart'>): boolean => {
  const heard = parts.map((part) => part.toLowerCase());
  const everyday = everydayWordsOf();
  if (heard.every((part) => everyday.has(part) || isOpeningWord({ word: part }))) {
    return false;
  }
  if (JOINT.test(word) || hasInnerCapital({ word })) {
    return true;
  }
  return heard.every((part) => part.length >= MIN_PART_LETTERS && !STOP_WORDS.has(part));
};

export const isSafeSwap = ({ parts, word, isAtSentenceStart }: Params): boolean =>
  parts.length === 1
    ? isSafeAlone({ parts, word, isAtSentenceStart })
    : isSafeTogether({ parts, word });
