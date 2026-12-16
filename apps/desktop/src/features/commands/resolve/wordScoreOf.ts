import { editDistanceOf } from './editDistanceOf';
import { phoneticKeyOf } from './phoneticKeyOf';

type Params = {
  readonly spoken: string;
  readonly target: string;
};

const MIN_PREFIX = 3;
const MIN_PHONETIC = 3;
const MIN_PHONETIC_WORD = 4;
const LONG_WORD = 8;
const MEDIUM_WORD = 5;
const MIN_SHARED_STEM = 5;
const SHARED_STEM_RATIO = 0.7;

type WordParams = {
  readonly word: string;
};

const hasDigit = ({ word }: WordParams): boolean => [...word].some((ch) => ch >= '0' && ch <= '9');

type LengthParams = {
  readonly length: number;
};

const typoBudgetOf = ({ length }: LengthParams): number => {
  if (length >= LONG_WORD) {
    return 2;
  }
  return length >= MEDIUM_WORD ? 1 : 0;
};

type StemParams = {
  readonly a: string;
  readonly b: string;
};

const sharedPrefixOf = ({ a, b }: StemParams): number => {
  let length = 0;
  while (length < a.length && length < b.length && a[length] === b[length]) {
    length += 1;
  }
  return length;
};

export const wordScoreOf = ({ spoken, target }: Params): number => {
  if (spoken === target) {
    return 1;
  }
  if (hasDigit({ word: spoken }) || hasDigit({ word: target })) {
    return 0;
  }
  if (spoken.length >= MIN_PREFIX && target.startsWith(spoken)) {
    return 0.9;
  }
  if (target.length >= MIN_PREFIX + 1 && spoken.startsWith(target)) {
    return 0.8;
  }
  const key = phoneticKeyOf({ word: spoken });
  if (
    key.length >= MIN_PHONETIC &&
    Math.min(spoken.length, target.length) >= MIN_PHONETIC_WORD &&
    key === phoneticKeyOf({ word: target })
  ) {
    return 0.85;
  }
  const shared = sharedPrefixOf({ a: spoken, b: target });
  const shortest = Math.min(spoken.length, target.length);
  if (shared >= MIN_SHARED_STEM && shared >= SHARED_STEM_RATIO * shortest) {
    return 0.7;
  }
  const max = typoBudgetOf({ length: Math.min(spoken.length, target.length) });
  const distance = max === 0 ? 1 : editDistanceOf({ a: spoken, b: target, max });
  return distance <= max && max > 0 ? 0.75 - 0.05 * distance : 0;
};
