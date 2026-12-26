import { STOP_WORDS } from './resolve/stopWords';
import { wordScoreOf } from './resolve/wordScoreOf';
import { wordsOf } from './resolve/wordsOf';

type Params = {
  readonly name: string;
  readonly goal: string;
  readonly said: string;
};

type HeardParams = {
  readonly wanted: ReadonlyArray<string>;
  readonly heard: ReadonlyArray<string>;
};

type StartParams = HeardParams & {
  readonly start: number;
};

type SpanParams = {
  readonly heard: ReadonlyArray<string>;
  readonly start: number;
  readonly end: number;
};

type PairParams = {
  readonly wanted: string;
  readonly heard: string;
};

type TextParams = {
  readonly text: string;
};

const SESSION_WORDS: ReadonlySet<string> = new Set(['session', 'sessione', 'sesion', 'sitzung']);

const PLACE_WORDS: ReadonlySet<string> = new Set([
  ...SESSION_WORDS,
  'in',
  'into',
  'inside',
  'nel',
  'nella',
  'dentro',
  'en',
  'dans',
  'im',
]);

const SAME_WORD = 0.7;

const ownWordsOf = ({ text }: TextParams): ReadonlyArray<string> =>
  wordsOf({ text }).filter((word) => !STOP_WORDS.has(word));

const isSameWord = ({ wanted, heard }: PairParams): boolean =>
  wordScoreOf({ spoken: wanted, target: heard }) >= SAME_WORD;

const missedCountOf = ({ wanted, heard }: HeardParams): number => {
  const left = [...heard];
  return wanted.filter((word) => {
    const exact = left.indexOf(word);
    const index =
      exact === -1 ? left.findIndex((other) => isSameWord({ wanted: word, heard: other })) : exact;
    if (index === -1) {
      return true;
    }
    left.splice(index, 1);
    return false;
  }).length;
};

const nameEndOf = ({ wanted, heard, start }: StartParams): number | null => {
  let matched = 0;
  for (let index = start; index < heard.length; index += 1) {
    const word = heard[index] ?? '';
    const next = wanted[matched] ?? '';
    if (isSameWord({ wanted: next, heard: word })) {
      matched += 1;
      if (matched === wanted.length) {
        return index + 1;
      }
      continue;
    }
    if (matched === 0 || !STOP_WORDS.has(word)) {
      return null;
    }
  }
  return null;
};

const isPlace = ({ heard, start, end }: SpanParams): boolean => {
  if (SESSION_WORDS.has(heard[end] ?? '')) {
    return true;
  }
  for (let index = start - 1; index >= 0; index -= 1) {
    const word = heard[index] ?? '';
    if (PLACE_WORDS.has(word)) {
      return true;
    }
    if (!STOP_WORDS.has(word)) {
      return false;
    }
  }
  return false;
};

export const isNamedApart = ({ name, goal, said }: Params): boolean => {
  const heard = wordsOf({ text: said });
  const wanted = ownWordsOf({ text: name });
  if (wanted.length === 0) {
    return false;
  }
  const goalWords = ownWordsOf({ text: goal });
  const missed = missedCountOf({ wanted: goalWords, heard });
  return heard.some((_, start) => {
    const end = nameEndOf({ wanted, heard, start });
    if (end === null || !isPlace({ heard, start, end })) {
      return false;
    }
    const rest = [...heard.slice(0, start), ...heard.slice(end)];
    return missedCountOf({ wanted: goalWords, heard: rest }) <= missed;
  });
};
