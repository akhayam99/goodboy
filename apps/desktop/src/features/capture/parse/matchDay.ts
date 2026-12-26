import type { CaptureToken, DayMatch, Matched } from './captureParseTypes';
import {
  DAY_PHRASES,
  DAY_WORDS,
  NEXT_SUFFIXES,
  NEXT_WORDS,
  WEEKDAY_PREFIXES,
  WEEKDAY_WORDS,
} from './captureVocabulary';
import { isPhraseAt } from './isPhraseAt';
import { matchDate } from './matchDate';

type Params = {
  readonly tokens: ReadonlyArray<CaptureToken>;
  readonly index: number;
};

const MAX_PREFIXES = 2;

const weekdayOf = ({ tokens, index }: Params): Matched<DayMatch> | null => {
  let cursor = index;
  let isNext = false;
  while (cursor - index < MAX_PREFIXES && WEEKDAY_PREFIXES.has(tokens[cursor]?.key ?? '')) {
    isNext = isNext || NEXT_WORDS.has(tokens[cursor]?.key ?? '');
    cursor += 1;
  }
  const weekday = WEEKDAY_WORDS.get(tokens[cursor]?.key ?? '');
  if (weekday === undefined) {
    return null;
  }
  cursor += 1;
  const hasSuffix = NEXT_SUFFIXES.has(tokens[cursor]?.key ?? '');
  const length = cursor - index + (hasSuffix ? 1 : 0);
  return { length, value: { kind: 'weekday', weekday, isNext: isNext || hasSuffix } };
};

export const matchDay = ({ tokens, index }: Params): Matched<DayMatch> | null => {
  const word = DAY_WORDS.get(tokens[index]?.key ?? '');
  if (word !== undefined) {
    return { length: 1, value: word };
  }
  for (const phrase of DAY_PHRASES) {
    if (isPhraseAt({ tokens, index, words: phrase.words })) {
      return { length: phrase.words.length, value: phrase.day };
    }
  }
  return weekdayOf({ tokens, index }) ?? matchDate({ tokens, index });
};
