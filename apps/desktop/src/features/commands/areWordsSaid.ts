import { STOP_WORDS } from './resolve/stopWords';
import { wordScoreOf } from './resolve/wordScoreOf';
import { wordsOf } from './resolve/wordsOf';

type Params = {
  readonly text: string;
  readonly said: string;
};

const GLUE: ReadonlySet<string> = new Set([
  'or',
  'is',
  'are',
  'be',
  'it',
  'its',
  'that',
  'this',
  'these',
  'them',
  'there',
  'whether',
  'if',
  'still',
  'any',
  'into',
  'inside',
  'from',
  'we',
  'you',
  'me',
  'o',
  'se',
  'ci',
  'sono',
  'essere',
  'questo',
  'questa',
  'quello',
  'quella',
  'ancora',
  'l',
  's',
]);

const SAME_WORD = 0.7;
const WORDS_PER_MISS = 8;

export const areWordsSaid = ({ text, said }: Params): boolean => {
  const heard = wordsOf({ text: said });
  const wanted = wordsOf({ text }).filter((word) => !STOP_WORDS.has(word) && !GLUE.has(word));
  if (wanted.length === 0) {
    return false;
  }
  const missed = wanted.filter(
    (word) => !heard.some((target) => wordScoreOf({ spoken: word, target }) >= SAME_WORD),
  );
  return missed.length <= Math.floor(wanted.length / WORDS_PER_MISS);
};
