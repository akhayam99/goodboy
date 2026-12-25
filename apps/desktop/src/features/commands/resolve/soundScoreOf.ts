import { editDistanceOf } from './editDistanceOf';
import { phoneticKeyOf } from './phoneticKeyOf';

type Params = {
  readonly spoken: string;
  readonly target: string;
};

export const SOUND_SCORE = 0.58;
const MIN_LETTERS = 5;
const MIN_KEY = 4;
const LETTERS_KEPT = 0.7;
const DIGIT = /\d/u;

export const soundScoreOf = ({ spoken, target }: Params): number => {
  const isTooShort = Math.min(spoken.length, target.length) < MIN_LETTERS;
  if (isTooShort || DIGIT.test(spoken) || DIGIT.test(target)) {
    return 0;
  }
  const spokenKey = phoneticKeyOf({ word: spoken });
  const targetKey = phoneticKeyOf({ word: target });
  if (spokenKey[0] !== targetKey[0]) {
    return 0;
  }
  const isKeyClose =
    Math.min(spokenKey.length, targetKey.length) >= MIN_KEY &&
    editDistanceOf({ a: spokenKey, b: targetKey, max: 1 }) <= 1;
  const longest = Math.max(spoken.length, target.length);
  const max = Math.floor(longest * (1 - LETTERS_KEPT) + Number.EPSILON);
  const isSpellingClose = max > 0 && editDistanceOf({ a: spoken, b: target, max }) <= max;
  return isKeyClose || isSpellingClose ? SOUND_SCORE : 0;
};
