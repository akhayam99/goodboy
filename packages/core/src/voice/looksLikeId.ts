import { isAbsolutePath } from '@goodboy/types/helpers';

const UUID_HEAD = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i;
const LONG_TOKEN = 16;

type Params = {
  readonly value: string;
};

type WordParams = {
  readonly word: string;
};

const isMixedToken = ({ word }: WordParams): boolean => {
  if (word.length < LONG_TOKEN) {
    return false;
  }
  const hasDigit = [...word].some((char) => char >= '0' && char <= '9');
  const hasLetter = [...word].some((char) => char.toLowerCase() !== char.toUpperCase());
  return hasDigit && hasLetter;
};

export const looksLikeId = ({ value }: Params): boolean => {
  const text = value.trim();
  if (UUID_HEAD.test(text)) {
    return true;
  }
  if (isAbsolutePath({ path: text }) || text.startsWith('~/') || text.startsWith('~\\')) {
    return true;
  }
  return text.split(' ').some((word) => isMixedToken({ word }));
};
