import { MAX_WORD_LETTERS } from './maxWordLetters';

type Params = {
  readonly word: string;
};

const MIN_WORD_LETTERS = 3;
const ONLY_LETTERS = /^\p{L}[\p{L}\p{M}_-]*$/u;

const isAllCapitals = ({ word }: Params): boolean =>
  word === word.toUpperCase() && word !== word.toLowerCase();

export const isLearnableWord = ({ word }: Params): boolean => {
  if (word.length > MAX_WORD_LETTERS || !ONLY_LETTERS.test(word)) {
    return false;
  }
  if (word.endsWith('-') || word.endsWith('_')) {
    return false;
  }
  return word.length >= MIN_WORD_LETTERS || (word.length === 2 && isAllCapitals({ word }));
};
